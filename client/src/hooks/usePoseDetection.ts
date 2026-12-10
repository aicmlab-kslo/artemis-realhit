import {
  anglesConfidence,
  computeAngles,
  type AngleId,
  type MeasuredAngles,
} from "@shared/angles";
import { tr } from "@/lib/i18n";
import {
  isPoseUsable,
  pickSide,
  roundAngle,
  sideConfidence,
  smoothAngle,
  type PoseLandmark,
  type PoseSide,
} from "@shared/pose";
import type { PoseLandmarker } from "@mediapipe/tasks-vision";
import { useCallback, useEffect, useRef, useState, type RefObject } from "react";

/**
 * MediaPipe 嘅 wasm 同模型檔要同 package.json 嘅 @mediapipe/tasks-vision 版本對齊。
 * 兩者都係公開資源，喺瀏覽器直接下載；影像本身唔會上傳，全部喺射手部機計。
 */
const MEDIAPIPE_VERSION = "0.10.21";
const WASM_BASE = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MEDIAPIPE_VERSION}/wasm`;
const MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task";

/** 每格更新一次骨架；數值就大約每 120ms 發佈一次，唔會拖慢輸入。 */
const PUBLISH_INTERVAL_MS = 120;

/**
 * 連續幾多格完全偵測唔到骨架，就當 GPU delegate 壞咗，自動轉 CPU。
 * 有啲瀏覽器／顯卡驅動開得到 GPU delegate，但一直交白卷。
 */
const EMPTY_FRAMES_BEFORE_CPU = 90;

/**
 * 某個角度連續幾多格量唔到，就唔再保留舊值（約 0.5 秒）。
 * 唔係嘅話，關節走出鏡頭之後會一直用緊最後一次嘅舊數字，判斷就會唔準。
 */
const MAX_STALE_FRAMES = 15;

/** 練習期間要一路影住，唔好畀部機自動熄屏（Screen Wake Lock）。 */
type ScreenWakeLock = { release: () => Promise<void> };
type NavigatorWithWakeLock = Navigator & {
  wakeLock?: { request: (type: "screen") => Promise<ScreenWakeLock> };
};

/**
 * MediaPipe（同佢用嘅 abseil）會用 console.error／console.warn 出自己嘅原生 log，例如
 * 「INFO: Created TensorFlow Lite XNNPACK delegate for CPU.」同
 * 「W1104 14:12:05 … gl_context.cc: OpenGL error checking is disabled」。
 * 呢啲係正常資訊（例如 GPU 唔得、自動轉 CPU），唔係網站錯誤，
 * 但會被錯誤監控當成 error 彈出嚟，干擾射手。
 *
 * 所以只將「原生格式」嘅訊息降級去 console.debug（開發者喺 DevTools 仍然睇得到），
 * 我哋自己程式碼嘅 error／warn 照舊原樣輸出。
 */
const NATIVE_LOG_PATTERN = /^(INFO|WARNING|VERBOSE|DEBUG)(:|\s)|^[IWEFV]\d{4}\s\d{2}:\d{2}:\d{2}/;

let nativeLogFilterInstalled = false;

function installNativeLogFilter(): void {
  if (nativeLogFilterInstalled || typeof console === "undefined") return;
  nativeLogFilterInstalled = true;
  (["error", "warn"] as const).forEach(level => {
    const original = console[level].bind(console);
    console[level] = (...args: unknown[]) => {
      if (typeof args[0] === "string" && NATIVE_LOG_PATTERN.test(args[0])) {
        console.debug(...args);
        return;
      }
      original(...args);
    };
  });
}

export type DetectorStatus = "idle" | "loading" | "running" | "error";

/**
 * 按機身方向要一段相機串流。
 *
 * iOS Safari 對 1080×1920 這類非標準直向解像度會退回橫向串流，所以直向時
 * 先要標準的 720×1280（不加 aspectRatio，避免約束衝突）；收到橫向時再
 * applyConstraints 一次，最後才試 1080×1920。
 */
async function acquireCameraStream(portrait: boolean): Promise<MediaStream> {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error(tr("此瀏覽器不支援鏡頭"));
  }
  const requestStream = (constraints: MediaTrackConstraints) =>
    navigator.mediaDevices.getUserMedia({ video: constraints, audio: false });
  const isLandscape = (candidate: MediaStream) => {
    const settings = candidate.getVideoTracks()[0]?.getSettings?.() ?? {};
    return Boolean(settings.width && settings.height && settings.width > settings.height);
  };

  if (!portrait) {
    return requestStream({
      facingMode: "user",
      width: { ideal: 1280 },
      height: { ideal: 720 },
    });
  }

  let stream = await requestStream({
    facingMode: "user",
    width: { ideal: 720 },
    height: { ideal: 1280 },
  });
  if (isLandscape(stream)) {
    const track = stream.getVideoTracks()[0];
    try {
      await track?.applyConstraints({ width: { ideal: 720 }, height: { ideal: 1280 } });
      await new Promise(resolve => setTimeout(resolve, 400));
    } catch {
      // 裝置不支援改約束就繼續試下一個解像度。
    }
  }
  if (isLandscape(stream)) {
    stream.getTracks().forEach(track => track.stop());
    stream = await requestStream({
      facingMode: "user",
      width: { ideal: 1080 },
      height: { ideal: 1920 },
    });
  }
  return stream;
}

export type FrameInfo = {
  landmarks: PoseLandmark[];
  /** 平滑後嘅角度（只包括量得到嘅關節，已四捨五入到 0.1°）。 */
  angles: MeasuredAngles;
  side: PoseSide;
  /** 所選關節用到嘅節點平均可見度，0–1。 */
  confidence: number;
  /** 至少量到一個關節角度。 */
  usable: boolean;
};

type Options = {
  /** 由呼叫方提供嘅 <video> 元素（一定要喺 DOM 度）。 */
  videoRef: RefObject<HTMLVideoElement | null>;
  /** 射手揀咗要量度嘅關節角度（來自 shared/angles.ts 目錄）。 */
  angleIds: AngleId[];
  /** 每一格都會叫；用嚟畫骨架（唔會觸發 React 更新）。 */
  onFrame?: (frame: FrameInfo) => void;
  /** 大約 8Hz 叫一次；用嚟填入數值。 */
  onAngles?: (frame: FrameInfo) => void;
  /** auto = 自動揀睇得清嘅一邊（影響拉弦手判斷同骨架顏色）。 */
  side: PoseSide | "auto";
  /** 用家選擇的鏡頭擷取方向；由呼叫方按機身方向給預設值。 */
  orientation: "portrait" | "landscape";
  /** 用家按過方向鍵後，轉向時不再自動重開，交由用家控制。 */
  manualOrientation: boolean;
};

function describeCameraError(error: unknown): string {
  const name = (error as { name?: string })?.name;
  switch (name) {
    case "NotAllowedError":
    case "SecurityError":
      return tr("請允許瀏覽器使用鏡頭，再試一次。");
    case "NotFoundError":
    case "OverconstrainedError":
      return tr("找不到鏡頭，請檢查連接。");
    case "NotReadableError":
      return tr("鏡頭可能被其他程式使用，請關閉後重試。");
    default: {
      const message = (error as Error)?.message ?? tr("未知錯誤");
      return tr("無法啟動鏡頭：{message}。請檢查網絡後重試。", { message });
    }
  }
}

type SmoothedEntry = { value: number; missing: number };

/**
 * 開鏡頭 + MediaPipe Pose Landmarker，即時算出射手揀咗嘅關節角度。
 *
 * 影片格會逐格餵去 detectForVideo（唔經伺服器），角度用指數平滑穩定之後
 * 再交去填數值。停止或者卸載元件時會熄鏡頭、釋放 model。
 */
export function usePoseDetection({
  videoRef,
  angleIds,
  onFrame,
  onAngles,
  side,
  orientation,
  manualOrientation,
}: Options) {
  const [status, setStatus] = useState<DetectorStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const [frame, setFrame] = useState<FrameInfo | null>(null);
  /** 原始鏡頭串流供獨立錄影使用；Delay Cam 保持畫面緩衝。 */
  const [stream, setStream] = useState<MediaStream | null>(null);
  /** 轉向後重開鏡頭的一刻，畫面會黑約一秒；用嚟顯示過渡提示。 */
  const [switching, setSwitching] = useState(false);

  const landmarkerRef = useRef<PoseLandmarker | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const smoothedRef = useRef<Map<AngleId, SmoothedEntry>>(new Map());
  const lastPublishRef = useRef(0);
  const statusRef = useRef<DetectorStatus>("idle");
  const sideRef = useRef<PoseSide | "auto">(side);
  const angleIdsRef = useRef<AngleId[]>(angleIds);
  const onFrameRef = useRef(onFrame);
  const onAnglesRef = useRef(onAngles);
  const switchingRef = useRef(false);
  const orientationRef = useRef(orientation);
  const manualOrientationRef = useRef(manualOrientation);

  useEffect(() => {
    orientationRef.current = orientation;
  }, [orientation]);

  useEffect(() => {
    manualOrientationRef.current = manualOrientation;
  }, [manualOrientation]);

  useEffect(() => {
    sideRef.current = side;
  }, [side]);
  useEffect(() => {
    angleIdsRef.current = angleIds;
    // 射手改咗要量度嘅關節：未再用到嘅平滑值可以清走。
    const keep = new Set(angleIds);
    for (const id of Array.from(smoothedRef.current.keys())) {
      if (!keep.has(id)) smoothedRef.current.delete(id);
    }
  }, [angleIds]);
  useEffect(() => {
    onFrameRef.current = onFrame;
    onAnglesRef.current = onAngles;
  });

  const wakeLockRef = useRef<ScreenWakeLock | null>(null);
  /** MediaPipe delegate；GPU 交白卷就轉 CPU（每次開鏡頭最多試一次）。 */
  const delegateRef = useRef<"GPU" | "CPU">("GPU");
  const emptyStreakRef = useRef(0);
  const cpuRetryRef = useRef(false);
  const restartRef = useRef(false);

  /** 練習期間一路影住射手，唔好畀部機自動熄屏；唔支援都唔影響偵測。 */
  const requestWakeLock = useCallback(async () => {
    const wakeLock = (navigator as NavigatorWithWakeLock).wakeLock;
    if (!wakeLock) return;
    try {
      wakeLockRef.current = await wakeLock.request("screen");
    } catch {
      wakeLockRef.current = null;
    }
  }, []);

  const stop = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    void wakeLockRef.current?.release().catch(() => undefined);
    wakeLockRef.current = null;
    streamRef.current?.getTracks().forEach(track => track.stop());
    streamRef.current = null;
    setStream(null);
    const video = videoRef.current;
    if (video) video.srcObject = null;
    landmarkerRef.current?.close();
    landmarkerRef.current = null;
    smoothedRef.current = new Map();
    statusRef.current = "idle";
    setStatus("idle");
    setFrame(null);
  }, []);

  /**
   * 轉向後只換鏡頭串流，不重載 MediaPipe：骨架模型繼續運作，回復最快。
   * 舊串流會在新串流播出後才停止，避免中間多一次黑畫面。
   */
  const restartStream = useCallback(async (nextOrientation?: "portrait" | "landscape") => {
    if (statusRef.current !== "running" || switchingRef.current) return;
    switchingRef.current = true;
    setSwitching(true);
    const previous = streamRef.current;
    try {
      const next = await acquireCameraStream(
        (nextOrientation ?? orientationRef.current) === "portrait",
      );
      const video = videoRef.current;
      if (!video) {
        next.getTracks().forEach(track => track.stop());
        return;
      }
      video.srcObject = next;
      await video.play();
      streamRef.current = next;
      setStream(next);
      previous?.getTracks().forEach(track => track.stop());
    } catch (switchError) {
      console.warn("[Camera] orientation switch failed", switchError);
    } finally {
      switchingRef.current = false;
      setSwitching(false);
    }
  }, []);

  const start = useCallback(async () => {
    if (statusRef.current === "loading" || statusRef.current === "running") return;

    // 開鏡頭之前裝好過濾器：模型初始化嗰刻就會出 MediaPipe 原生 log。
    installNativeLogFilter();

    statusRef.current = "loading";
    setStatus("loading");
    setError(null);

    try {
      // 手機直向時要直向畫面：如果照樣要 1280x720（橫向），
      // 塞入直向框就要裁走左右兩邊，畫面同骨架都會睇落歪歪斜斜。
      const stream = await acquireCameraStream(orientationRef.current === "portrait");
      streamRef.current = stream;
      setStream(stream);

      const video = videoRef.current;
      if (!video) throw new Error(tr("鏡頭畫面尚未準備好"));
      video.srcObject = stream;
      await video.play();

      const vision = await import("@mediapipe/tasks-vision");
      const fileset = await vision.FilesetResolver.forVisionTasks(WASM_BASE);

      const baseOptions = (delegate: "GPU" | "CPU") => ({
        baseOptions: { modelAssetPath: MODEL_URL, delegate },
        runningMode: "VIDEO" as const,
        numPoses: 1,
        minPoseDetectionConfidence: 0.5,
        minPosePresenceConfidence: 0.5,
        minTrackingConfidence: 0.5,
      });

      let landmarker: PoseLandmarker;
      try {
        landmarker = await vision.PoseLandmarker.createFromOptions(
          fileset,
          baseOptions(delegateRef.current),
        );
      } catch {
        // 冇 GPU 就退回 CPU；慢少少但一樣用得。
        delegateRef.current = "CPU";
        landmarker = await vision.PoseLandmarker.createFromOptions(fileset, baseOptions("CPU"));
      }
      landmarkerRef.current = landmarker;
      emptyStreakRef.current = 0;

      statusRef.current = "running";
      setStatus("running");
      void requestWakeLock();

      const tick = () => {
        if (restartRef.current) {
          // GPU 一直偵測唔到：改用 CPU 重開一次。
          restartRef.current = false;
          stop();
          void start();
          return;
        }
        const currentVideo = videoRef.current;
        const currentLandmarker = landmarkerRef.current;
        if (!currentVideo || !currentLandmarker) return;

        if (currentVideo.readyState >= 2) {
          let landmarks: PoseLandmark[] = [];
          try {
            const result = currentLandmarker.detectForVideo(currentVideo, performance.now());
            landmarks = (result.landmarks?.[0] ?? []) as PoseLandmark[];
          } catch (detectError) {
            console.warn("[Pose] detect failed", detectError);
          }

          if (landmarks.length > 0) {
            emptyStreakRef.current = 0;
          } else {
            emptyStreakRef.current += 1;
            if (
              emptyStreakRef.current >= EMPTY_FRAMES_BEFORE_CPU &&
              delegateRef.current === "GPU" &&
              !cpuRetryRef.current
            ) {
              cpuRetryRef.current = true;
              delegateRef.current = "CPU";
              restartRef.current = true;
            }
          }

          const preferred = sideRef.current;
          const chosen: PoseSide =
            preferred === "auto" ? (landmarks.length > 0 ? pickSide(landmarks) : "right") : preferred;

          const ids = angleIdsRef.current;
          const raw = computeAngles(landmarks, ids);
          const angles: MeasuredAngles = {};
          const nextSmoothed = new Map<AngleId, SmoothedEntry>();
          for (const id of ids) {
            const previous = smoothedRef.current.get(id) ?? null;
            const current = raw[id] ?? null;
            const value = smoothAngle(previous?.value ?? null, current);
            const missing = current === null ? (previous?.missing ?? 0) + 1 : 0;
            if (value === null) continue;
            if (missing > MAX_STALE_FRAMES) continue; // 太耐量唔到：唔好再報舊數字
            nextSmoothed.set(id, { value, missing });
            angles[id] = roundAngle(value);
          }
          smoothedRef.current = nextSmoothed;

          const info: FrameInfo = {
            landmarks,
            angles,
            side: chosen,
            confidence:
              landmarks.length === 0
                ? 0
                : ids.length > 0
                  ? anglesConfidence(landmarks, ids)
                  : sideConfidence(landmarks, chosen),
            usable: landmarks.length > 0 && Object.keys(angles).length > 0,
          };

          onFrameRef.current?.(info);

          const now = performance.now();
          if (now - lastPublishRef.current >= PUBLISH_INTERVAL_MS) {
            lastPublishRef.current = now;
            setFrame(info);
            onAnglesRef.current?.(info);
          }
        }

        rafRef.current = requestAnimationFrame(tick);
      };

      rafRef.current = requestAnimationFrame(tick);
    } catch (startError) {
      stop();
      setError(describeCameraError(startError));
      statusRef.current = "error";
      setStatus("error");
    }
  }, [stop, requestWakeLock]);

  // 卸載時一定要熄鏡頭，唔好長開住用戶部機嘅鏡頭。
  useEffect(() => () => stop(), [stop]);

  // 機身由直向轉橫向（或相反）時重開串流，讓相機重新判斷輸出方向。
  // resize 會連續觸發，所以等 450ms 穩定後才做，且只在直／橫類別真正改變時才重開。
  useEffect(() => {
    let portrait = window.innerHeight > window.innerWidth;
    let timer: number | undefined;
    const schedule = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        const next = window.innerHeight > window.innerWidth;
        if (next === portrait) return;
        portrait = next;
        // 用家按過「直向／橫向」鍵就以他的選擇為準，不再自動跟機身轉。
        if (manualOrientationRef.current) return;
        void restartStream(next ? "portrait" : "landscape");
      }, 450);
    };
    window.addEventListener("orientationchange", schedule);
    window.addEventListener("resize", schedule);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("orientationchange", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [restartStream]);

  // 由背景返返嚟（例如撳過其他 app）就再要一次 wake lock。
  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible" && statusRef.current === "running") {
        void requestWakeLock();
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => document.removeEventListener("visibilitychange", onVisibilityChange);
  }, [requestWakeLock]);

  return { status, error, frame, stream, switching, start, stop, restartStream };
}
