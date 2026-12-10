import { ShotStrip } from "@/components/archery/ShotStrip";
import { tr } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { Disclosure } from "@/components/archery/Disclosure";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useDelayCam } from "@/hooks/useDelayCam";
import { useCameraRecorder } from "@/hooks/useCameraRecorder";
import { usePoseDetection, type FrameInfo } from "@/hooks/usePoseDetection";
import { cameraRotation, rotatedBox, shouldAutoRotate, type CameraRotation } from "@/lib/cameraOrientation";
import { cn } from "@/lib/utils";
import {
  AutoShotDetector,
  SENSITIVITY_LABELS,
  SENSITIVITY_PRESETS,
  type AutoPhase,
  type DrawHandSignal,
  type Sensitivity,
} from "@shared/autoShot";
import { angleShort, type AngleId, type MeasuredAngles } from "@shared/angles";
import { formatDateLabel, formatAngle, formatRate } from "@shared/date";
import type { DayTotals, JointRange, ShotRecord } from "@shared/domain";
import type { PoseLandmark, PoseSide } from "@shared/pose";
import { Camera, CameraOff, Circle, Download, Loader2, Maximize2, Minimize2, ScanLine, Square, Trash2 } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";

/** 自動數箭嘅設定同回報。 */
export type AutoCountProps = {
  enabled: boolean;
  onEnabledChange: (value: boolean) => void;
  sensitivity: Sensitivity;
  onSensitivityChange: (value: Sensitivity) => void;
  /** 每個關節都接咗鏡頭先可以自動數。 */
  ready: boolean;
  /** 未接好時嘅一鍵接駁。 */
  onQuickMap: () => void;
  /** 放箭嗰下會叫（已經平滑、判斷過）。 */
  onShot: (frame: FrameInfo) => void;
};

type Props = {
  /** 大約 8Hz：平滑後嘅關節角度（用來填手動入箭欄）。 */
  onAngles?: (frame: FrameInfo) => void;
  auto: AutoCountProps;
  side: PoseSide | "auto";
  onSideChange: (side: PoseSide | "auto") => void;
  /** 要量度嘅關節（只包括已接鏡頭嘅）。 */
  joints: JointRange[];
  /** 通知父層「而家偵測緊」。 */
  onRunningChange?: (running: boolean) => void;
  /** 今日統計（計數器同延遲鏡頭係同一個區塊）。 */
  date: string;
  totals: DayTotals;
  monthLabel?: string;
  monthTotals?: DayTotals;
  shots: ShotRecord[];
};

const CONNECTIONS: [number, number][] = [
  [11, 13],
  [13, 15],
  [15, 19],
  [12, 14],
  [14, 16],
  [16, 20],
  [11, 12],
  [11, 23],
  [12, 24],
  [23, 24],
  [23, 25],
  [24, 26],
];

const ACTIVE_INDEX = {
  left: { shoulder: 11, elbow: 13, wrist: 15 },
  right: { shoulder: 12, elbow: 14, wrist: 16 },
} as const;

const GOLD = "#e8b44c";
const BONE = "rgba(245,243,236,0.45)";
const BONE_ACTIVE = "rgba(232,180,76,0.95)";

const SIDE_OPTIONS: { value: PoseSide | "auto"; label: string }[] = [
  { value: "auto", label: "自動" },
  { value: "right", label: "右手" },
  { value: "left", label: "左手" },
];

const SENSITIVITY_ORDER: Sensitivity[] = ["low", "normal", "high"];

const PHASE_TEXT: Record<AutoPhase, string> = {
  idle: "等待開弓…",
  anchoring: "保持滿弓穩定…",
  anchored: "滿弓穩定，可放箭",
  cooldown: "已記錄一支",
};

/** 延遲秒數只控制畫面緩衝，與影片錄影無關。 */
const DELAY_KEY = "archery.delaySeconds";
const ANGLES_KEY = "archery.showAngles";

function recordingTime(seconds: number): string {
  const elapsed = Math.max(0, Math.floor(seconds));
  return `${Math.floor(elapsed / 60)}:${String(elapsed % 60).padStart(2, "0")}`;
}

function readFlag(key: string, fallback: boolean): boolean {
  try {
    const stored = localStorage.getItem(key);
    if (stored === "1") return true;
    if (stored === "0") return false;
  } catch {
    // 私密模式：唔緊要。
  }
  return fallback;
}

function readNumber(key: string, fallback: number, min: number, max: number): number {
  try {
    const stored = Number(localStorage.getItem(key));
    if (Number.isFinite(stored) && stored >= min && stored <= max) return stored;
  } catch {
    // 私密模式：唔緊要。
  }
  return fallback;
}

function remember(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // 唔緊要。
  }
}

/** 喺影片上面畫骨架：金色 = 量度緊嗰邊嘅肩／肘／腕。 */
function drawSkeleton(
  ctx: CanvasRenderingContext2D,
  landmarks: PoseLandmark[],
  side: PoseSide,
  width: number,
  height: number,
): void {
  const active: number[] = Object.values(ACTIVE_INDEX[side]);
  ctx.lineWidth = Math.max(2, width / 300);
  ctx.lineCap = "round";

  for (const [from, to] of CONNECTIONS) {
    const a = landmarks[from];
    const b = landmarks[to];
    if (!a || !b) continue;
    const highlighted = active.includes(from) || active.includes(to);
    ctx.strokeStyle = highlighted ? BONE_ACTIVE : BONE;
    ctx.beginPath();
    ctx.moveTo(a.x * width, a.y * height);
    ctx.lineTo(b.x * width, b.y * height);
    ctx.stroke();
  }

  for (let index = 0; index < landmarks.length; index += 1) {
    const point = landmarks[index];
    if (!point) continue;
    const highlighted = active.includes(index);
    ctx.fillStyle = highlighted ? GOLD : "rgba(245,243,236,0.6)";
    ctx.beginPath();
    ctx.arc(
      point.x * width,
      point.y * height,
      highlighted ? width / 110 : width / 190,
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }
}

export function LiveCoachPanel({
  onAngles,
  auto,
  side,
  onSideChange,
  joints,
  onRunningChange,
  date,
  totals,
  monthLabel,
  monthTotals,
  shots,
}: Props) {
  /** 射手揀咗要量度嘅關節角度（設定頁嘅目錄）。 */
  const angleIds = useMemo(() => joints.map(joint => joint.angleId as AngleId), [joints]);
  const liveRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const toolbarRef = useRef<HTMLDivElement | null>(null);
  const [toolbarHeight, setToolbarHeight] = useState(64);

  const detectorRef = useRef<AutoShotDetector | null>(null);
  const [phase, setPhase] = useState<AutoPhase>("idle");
  const [unclear, setUnclear] = useState(false);
  const phaseRef = useRef<AutoPhase>("idle");
  const autoRef = useRef(auto);
  const onShotRef = useRef(auto.onShot);
  const drawHandRef = useRef<string>("");

  const dateLabel = formatDateLabel(date);
  const [mode, setMode] = useState<"delay" | "live">("live");
  /** 專注模式：鏡頭畫面用盡成個螢幕，其他介面收埋。 */
  const [focusMode, setFocusMode] = useState(true);

  const [delaySeconds, setDelaySeconds] = useState(() => readNumber(DELAY_KEY, 5, 1, 15));
  /** 畫面要「填滿」（裁切）定「完整」（留黑邊）。 */
  const [fillMode, setFillMode] = useState(() => {
    try {
      return localStorage.getItem("archery.camFill") === "1";
    } catch {
      return false;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem("archery.camFill", fillMode ? "1" : "0");
    } catch {
      // 私密模式：唔記住。
    }
  }, [fillMode]);
  const [showAngles, setShowAngles] = useState(() => readFlag(ANGLES_KEY, true));
  /** 鏡頭實際畫面比例：令鏡頭框跟住畫面，唔會裁走或者壓扁骨架。 */
  const [streamAspect, setStreamAspect] = useState<number | null>(null);

  /** 手機直向但鏡頭回傳橫向串流時，把畫面轉正。 */
  const [rotation, setRotation] = useState<CameraRotation>(0);
  /** 用家選擇的鏡頭擷取方向（直向／橫向），會記住上一次選擇。 */
  const [captureOrientation, setCaptureOrientation] = useState<"portrait" | "landscape">(() => {
    const saved = localStorage.getItem("archery.camOrientation");
    if (saved === "portrait" || saved === "landscape") return saved;
    return window.innerHeight >= window.innerWidth ? "portrait" : "landscape";
  });
  /** 用家按過方向鍵後，機身轉向不再自動重開鏡頭。 */
  const [manualOrientation, setManualOrientation] = useState(
    () => localStorage.getItem("archery.camOrientationManual") === "1",
  );
  const [stageSize, setStageSize] = useState({ width: 0, height: 0 });
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [drawHand, setDrawHand] = useState<DrawHandSignal | null>(null);
  const showAnglesRef = useRef(showAngles);

  // 每格畫面都要讀呢個 ref，所以要保持同步（唔可以等 effect）。
  showAnglesRef.current = showAngles;

  useEffect(() => {
    autoRef.current = auto;
    onShotRef.current = auto.onShot;
  }, [auto]);

  useEffect(() => {
    detectorRef.current?.setConfig(SENSITIVITY_PRESETS[auto.sensitivity]);
  }, [auto.sensitivity]);

  useEffect(() => {
    remember(DELAY_KEY, String(delaySeconds));
  }, [delaySeconds]);


  const handleFrame = useCallback((info: FrameInfo) => {
    const canvas = canvasRef.current;
    const video = liveRef.current;
    if (canvas && video) {
      const width = video.videoWidth || canvas.width || 640;
      const height = video.videoHeight || canvas.height || 480;
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      const aspect = width / height;
      if (Number.isFinite(aspect) && aspect > 0.2 && aspect < 3) {
        setStreamAspect(current =>
          current !== null && Math.abs(current - aspect) <= 0.01 ? current : aspect,
        );
      }
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.clearRect(0, 0, width, height);
        if (showAnglesRef.current && info.landmarks.length > 0) {
          drawSkeleton(ctx, info.landmarks, info.side, width, height);
        }
      }
    }

    if (!autoRef.current.enabled) {
      if (phaseRef.current !== "idle") {
        phaseRef.current = "idle";
        setPhase("idle");
      }
      return;
    }

    if (!detectorRef.current) {
      detectorRef.current = new AutoShotDetector(SENSITIVITY_PRESETS[autoRef.current.sensitivity]);
    }

    const usable = Object.keys(info.angles).length > 0;
    const result = detectorRef.current.push({
      t: performance.now(),
      landmarks: info.landmarks,
      angles: info.angles,
      usable,
    });

    if (result.events.length > 0) {
      setUnclear(false);
      onShotRef.current?.(info);
    } else if (result.skipped === "unclear") {
      setUnclear(true);
      window.setTimeout(() => setUnclear(false), 4000);
    }

    if (result.phase !== phaseRef.current) {
      phaseRef.current = result.phase;
      setPhase(result.phase);
    }

    // 拉弦手現況（下巴／頸後）：同上一格唔同先更新，慳啲 render。
    const signalKey = result.drawHand
      ? `${result.drawHand.side}-${result.drawHand.zone}-${Math.round(result.drawHand.neckAngle)}`
      : "";
    if (signalKey !== drawHandRef.current) {
      drawHandRef.current = signalKey;
      setDrawHand(result.drawHand);
    }
  }, []);

  const { status, error, frame, stream, switching, start, stop, restartStream } = usePoseDetection({
    angleIds,
    videoRef: liveRef,
    onFrame: handleFrame,
    onAngles,
    side,
    orientation: captureOrientation,
    manualOrientation,
  });

  const delayCam = useDelayCam({ videoRef: liveRef, delaySeconds, enabled: status === "running" });

  // 換串流（例如按「直向／橫向」）時即刻更新鏡頭框比例，不必等下一格偵測。
  useEffect(() => {
    const video = liveRef.current;
    if (!video) return;
    const update = () => {
      if (!video.videoWidth || !video.videoHeight) return;
      const aspect = video.videoWidth / video.videoHeight;
      if (aspect > 0.2 && aspect < 3) setStreamAspect(aspect);
    };
    update();
    video.addEventListener("loadedmetadata", update);
    video.addEventListener("resize", update);
    return () => {
      video.removeEventListener("loadedmetadata", update);
      video.removeEventListener("resize", update);
    };
  }, [stream]);
  const recorder = useCameraRecorder({ stream, running: status === "running" });

  // 練習中（鏡頭開住）才用專注模式：未開鏡頭就保持正常介面。
  useEffect(() => {
    const active = focusMode && status === "running";
    document.documentElement.classList.toggle("focus-cam", active);
    return () => document.documentElement.classList.remove("focus-cam");
  }, [focusMode, status]);

  // 退出只影響這次練習；重新啟動永遠回到全屏。
  const startCamera = () => {
    setFocusMode(true);
    setMode("live");
    void start();
  };

  const stopCamera = () => {
    recorder.stop();
    stop();
  };

  const running = status === "running";
  const loading = status === "loading";
  /** 串流一接上就校正方向，不必等 MediaPipe 載入完成。 */
  const cameraActive = running || loading;
  const angles: MeasuredAngles = frame?.angles ?? {};
  const confidence = frame?.confidence ?? 0;
  const autoOn = auto.enabled && auto.ready;

  const recordLabel = recorder.stopping
    ? tr("正在完成錄影…")
    : recorder.recording
      ? tr("停止錄影")
      : recorder.clip && !recorder.downloaded
        ? tr("下載影片")
        : tr("開始錄影");

  const handleRecordingAction = () => {
    if (recorder.recording) recorder.stop();
    else if (recorder.clip && !recorder.downloaded) recorder.download();
    else recorder.start();
  };

  // 控制列換行或安全區域改變時，計數浮層仍保持在其上方。
  useEffect(() => {
    if (!running || !toolbarRef.current) return;
    const toolbar = toolbarRef.current;
    const measure = () => {
      const height = Math.ceil(toolbar.getBoundingClientRect().height);
      if (height > 0) setToolbarHeight(height);
    };
    measure();
    if (typeof ResizeObserver !== "undefined") {
      const observer = new ResizeObserver(measure);
      observer.observe(toolbar);
      return () => observer.disconnect();
    }
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [running]);

  // 量度鏡頭框：旋轉 90° 時要用交換後的長闊，畫面才不會被裁掉。
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const measure = () =>
      setStageSize(current => {
        const width = stage.clientWidth;
        const height = stage.clientHeight;
        return current.width === width && current.height === height
          ? current
          : { width, height };
      });
    measure();
    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", measure);
      return () => window.removeEventListener("resize", measure);
    }
    const observer = new ResizeObserver(measure);
    observer.observe(stage);
    return () => observer.disconnect();
  }, []);

  // 串流方向與視窗方向不一致就轉 90°；iOS 由系統轉正，不會啟用。
  const updateRotation = useCallback(() => {
    const video = liveRef.current;
    if (!cameraActive || !video?.videoWidth || !shouldAutoRotate()) {
      setRotation(0);
      return;
    }
    setRotation(
      cameraRotation(video.videoWidth, video.videoHeight, window.innerWidth, window.innerHeight),
    );
  }, [cameraActive]);

  useEffect(() => {
    if (!cameraActive) {
      setRotation(0);
      return;
    }
    updateRotation();
    const video = liveRef.current;
    video?.addEventListener("resize", updateRotation);
    video?.addEventListener("loadedmetadata", updateRotation);
    const timer = window.setInterval(updateRotation, 1500);
    window.addEventListener("resize", updateRotation);
    window.addEventListener("orientationchange", updateRotation);
    return () => {
      video?.removeEventListener("resize", updateRotation);
      video?.removeEventListener("loadedmetadata", updateRotation);
      window.clearInterval(timer);
      window.removeEventListener("resize", updateRotation);
      window.removeEventListener("orientationchange", updateRotation);
    };
  }, [cameraActive, updateRotation]);

  /** 一鍵切換直向／橫向：重開鏡頭串流，並記住這個選擇。 */
  const toggleOrientation = () => {
    const next = captureOrientation === "portrait" ? "landscape" : "portrait";
    setCaptureOrientation(next);
    setManualOrientation(true);
    localStorage.setItem("archery.camOrientation", next);
    localStorage.setItem("archery.camOrientationManual", "1");
    void restartStream(next);
  };

  // 轉正後先用「完整」畫面：橫向串流轉直後若用「填滿」，左右會被裁走並放大。
  const rotatedRef = useRef(false);
  useEffect(() => {
    const rotated = rotation !== 0;
    if (rotated && !rotatedRef.current) setFillMode(false);
    rotatedRef.current = rotated;
  }, [rotation]);

  useEffect(() => {
    onRunningChange?.(running);
    if (!running) {
      detectorRef.current?.reset();
      phaseRef.current = "idle";
      setPhase("idle");
      setDrawHand(null);
    }
  }, [running, onRunningChange]);

  useEffect(() => {
    remember(ANGLES_KEY, showAngles ? "1" : "0");
  }, [showAngles]);


  return (
    <Card className="border-border/70 bg-card/60">
      <CardHeader className="hide-in-focus flex flex-row flex-wrap items-center justify-between gap-3 pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <Camera className="h-4 w-4 text-target-gold" />
          {tr("練習鏡頭")}
        </CardTitle>

        <div className="flex items-center gap-2">
          {recorder.recording && (
            <span className="flex items-center gap-1.5 text-xs text-fail">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-fail" />
              {tr("錄影中 {time}", { time: recordingTime(recorder.elapsedSeconds) })}
            </span>
          )}
          <Button
            type="button"
            variant={running ? "outline" : "default"}
            size="sm"
            disabled={loading}
            onClick={() => {
              if (running || loading) {
                stopCamera();
                return;
              }
              startCamera();
            }}
            className={cn(!running && "hidden sm:inline-flex")}
          >
            {loading ? (
              <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
            ) : running ? (
              <CameraOff className="mr-1.5 h-3.5 w-3.5" />
            ) : (
              <Camera className="mr-1.5 h-3.5 w-3.5" />
            )}
            {loading ? tr("啟動中…") : running ? tr("關閉鏡頭") : tr("開啟鏡頭")}
          </Button>
        </div>
      </CardHeader>

      <CardContent className="space-y-3 px-2 sm:px-3">
        {/* 影像 + 計數器：同一個位置（HUD 疊喺延遲畫面上） */}
        <div
          ref={stageRef}
          className={cn(
            "relative overflow-hidden rounded-xl border border-border/60 bg-black",
            "focus-stage",
            running
              ? "cam-stage h-[calc(100dvh-10rem)] w-full"
              : "h-[min(65dvh,42rem)] w-full",
          )}
          style={{
            ...(running && streamAspect ? { "--cam-aspect": String(streamAspect) } : {}),
            "--camera-toolbar-height": `${toolbarHeight}px`,
          } as CSSProperties}
        >
          {/* 影像、延遲緩衝與骨架一起旋轉，自拍鏡像放在最外層，轉向後仍然是左右反轉。 */}
          <div
            className="absolute"
            style={
              rotation !== 0 && stageSize.width > 0
                ? {
                    left: "50%",
                    top: "50%",
                    width: rotatedBox(stageSize.width, stageSize.height, rotation).width,
                    height: rotatedBox(stageSize.width, stageSize.height, rotation).height,
                    transform: `translate(-50%, -50%) scaleX(-1) rotate(${rotation}deg)`,
                  }
                : { inset: 0, transform: "scaleX(-1)" }
            }
          >
            <video
              ref={liveRef}
              className={cn(
                "absolute inset-0 h-full w-full",
                fillMode ? "object-cover" : "object-contain",
                mode === "delay" && "opacity-0",
              )}
              playsInline
              muted
              autoPlay
            />
            {/* 延遲畫面：由 useDelayCam 嘅畫面緩衝直接畫出嚟 */}
            <canvas
              ref={delayCam.canvasRef}
              className={cn(
                "absolute inset-0 h-full w-full",
                fillMode ? "object-cover" : "object-contain",
                mode !== "delay" && "opacity-0",
              )}
            />
            <canvas
              ref={canvasRef}
              className={cn(
                "pointer-events-none absolute inset-0 h-full w-full",
                fillMode ? "object-cover" : "object-contain",
                mode === "delay" && "opacity-0",
              )}
            />
          </div>

          {/* 左上：狀態 */}
          {switching && (
            <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/75 backdrop-blur-sm">
              <span className="flex items-center gap-2 rounded-full border border-white/15 bg-black/70 px-4 py-2 text-sm font-medium text-white">
                <Loader2 className="h-4 w-4 animate-spin text-target-gold" />
                {tr("正在切換鏡頭方向…")}
              </span>
            </div>
          )}

          {running && (
            <div className="absolute left-3 top-3 flex flex-col items-start gap-1.5">
              <span className="rounded-full bg-black/60 px-2.5 py-1 text-xs font-medium text-white backdrop-blur">
                {mode === "delay" ? tr("延遲 {seconds} 秒", { seconds: delaySeconds }) : tr("即時畫面")}
              </span>
              {recorder.recording && (
                <span className="flex items-center gap-1.5 rounded-full bg-black/60 px-2.5 py-1 text-xs text-white backdrop-blur">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-fail" />
                  {tr("錄影中 {time}", { time: recordingTime(recorder.elapsedSeconds) })}
                </span>
              )}
              {recorder.stopping && (
                <span className="rounded-full bg-black/60 px-2.5 py-1 text-xs text-white">
                  {tr("正在完成錄影…")}
                </span>
              )}
            </div>
          )}

          {/* 右上：滿弓／放箭狀態（企遠都睇得到） */}
          {running && (
            <div className="absolute right-3 top-3 max-w-[55%] text-right">
              <span
                className={cn(
                  "inline-block rounded-full px-3.5 py-1.5 text-sm font-semibold shadow-lg",
                  phase === "anchored" && "bg-target-gold text-primary-foreground",
                  phase === "anchoring" && "bg-black/70 text-white",
                  phase === "cooldown" && "bg-success text-white",
                  phase === "idle" && "bg-black/60 text-white",
                )}
              >
                {autoOn ? tr(PHASE_TEXT[phase]) : tr("自動數箭已關")}
              </span>
            </div>
          )}

          {/* 左下：計數器（與影像同一位置） */}
          {running && (
          <div className="camera-count absolute left-2 max-w-[calc(100%-1rem)] rounded-xl bg-black/55 px-2.5 py-1.5 backdrop-blur sm:left-3 sm:px-3 sm:py-2">
            <div className="flex items-baseline gap-1.5">
              <span className="hud-count numeral text-2xl font-semibold leading-none text-target-gold sm:text-3xl">
                {totals.success}
              </span>
              <span className="text-[10px] leading-tight text-white/80 sm:text-xs">
                {tr("支有效練習")}
              </span>
              <span className="numeral text-[10px] leading-tight text-white/55 sm:text-xs">
                {dateLabel}
              </span>
            </div>
            <div className="numeral mt-0.5 text-[10px] leading-tight text-white/80 sm:text-xs">
              {tr("今日 {total} 支 · 成功率 {rate}", {
                total: totals.total,
                rate: totals.total > 0 ? formatRate(totals.successRate) : "—",
              })}
            </div>
            {monthTotals && monthLabel && (
              <div className="numeral text-[10px] leading-tight text-white/70 sm:text-xs">
                {tr("本月 {month}：{success} 支有效 · 共 {total} 支", {
                  month: monthLabel,
                  success: monthTotals.success,
                  total: monthTotals.total,
                })}
              </div>
            )}
          </div>)
          }

          {/* 控制列疊在影像上，不佔另一半螢幕。 */}
          {running && (
          <div ref={toolbarRef} className="camera-toolbar absolute inset-x-0 bottom-0 z-10 flex flex-wrap items-center justify-end gap-1 bg-gradient-to-t from-black/65 to-transparent px-3 pt-5">
            <button
              type="button"
              onClick={() => setMode(value => value === "delay" ? "live" : "delay")}
              aria-label={mode === "delay" ? tr("切換至即時畫面") : tr("切換至延遲回顧")}
              className="camera-tool"
            >
              {mode === "delay" ? tr("即時") : tr("延遲")}
            </button>
            <button
              type="button"
              onClick={() => setShowAngles(value => !value)}
              aria-pressed={showAngles}
              aria-label={showAngles ? tr("角度顯示：開") : tr("角度顯示：關")}
              className="camera-tool"
            >
              <ScanLine className={cn("h-4 w-4", showAngles && "text-target-gold")} />
            </button>
            <button
              type="button"
              onClick={() => setFillMode(value => !value)}
              className="camera-tool"
              aria-label={fillMode ? tr("顯示完整畫面") : tr("填滿畫面")}
              title={fillMode ? tr("顯示完整畫面") : tr("填滿（裁切）")}
            >
              {fillMode ? tr("完整") : tr("填滿")}
            </button>
            <button
              type="button"
              onClick={toggleOrientation}
              className="camera-tool"
              aria-label={tr("切換直向／橫向")}
              title={tr("切換直向／橫向")}
            >
              {captureOrientation === "portrait" ? tr("直向") : tr("橫向")}
            </button>
            {recorder.supported && (
              <button
                type="button"
                onClick={handleRecordingAction}
                disabled={recorder.stopping}
                aria-label={recordLabel}
                aria-pressed={recorder.recording || undefined}
                title={recordLabel}
                className="camera-tool disabled:opacity-50"
              >
                {recorder.stopping ? <Loader2 className="h-4 w-4 animate-spin" />
                  : recorder.recording ? <Square className="h-4 w-4 fill-current text-fail" />
                    : recorder.clip && !recorder.downloaded ? <Download className="h-4 w-4 text-target-gold" />
                      : <Circle className="h-4 w-4 fill-current text-fail" />}
              </button>
            )}
            <button
              type="button"
              onClick={() => setFocusMode(value => !value)}
              aria-label={focusMode ? tr("返回控制與設定") : tr("放大畫面")}
              className="camera-tool"
            >
              {focusMode ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
              <span className="hidden sm:inline">{focusMode ? tr("設定") : tr("放大")}</span>
            </button>
            <button type="button" onClick={stopCamera} aria-label={tr("關閉鏡頭")} className="camera-tool">
              <CameraOff className="h-4 w-4" />
            </button>
          </div>
          )}

          {running && mode === "live" && showAngles && joints.length > 0 && (
            <div className="absolute left-3 top-24 flex max-w-[min(45%,14rem)] flex-col gap-1 overflow-y-auto" style={{ maxHeight: "max(0px, calc(100% - var(--camera-toolbar-height, 4rem) - 12rem))" }} aria-live="off">
              {joints.map(joint => {
                const value = angles[joint.angleId as AngleId];
                const inRange = typeof value === "number" && value >= joint.minAngle && value <= joint.maxAngle;
                return (
                  <span key={joint.id} className={cn("rounded-md bg-black/60 px-2 py-1 text-xs backdrop-blur", typeof value !== "number" ? "text-white/70" : inRange ? "text-success" : "text-fail")}>
                    {angleShort(joint.angleId as AngleId)} <strong className="numeral text-sm">{typeof value === "number" ? `${formatAngle(value)}°` : "—"}</strong>
                  </span>
                );
              })}
            </div>
          )}

          {/* 右下：今日每支箭 */}
          {shots.length > 0 && (
            <div className="camera-shot-dots absolute right-3 hidden max-w-[40%] sm:block">
              <div className="rounded-xl bg-black/55 px-3 py-2 backdrop-blur">
                <div className="mb-1.5 text-xs text-white/70">
                  {tr("今日每支箭（{count}）", { count: shots.length })}
                </div>
                <div className="flex max-w-[280px] flex-wrap items-center gap-1">
                  {shots.slice(-40).map((shot, index) => (
                    <span
                      key={shot.id}
                      title={tr(shot.isSuccess ? "第 {index} 支 · 有效練習" : "第 {index} 支 · 未達標", {
                index: shots.length - Math.min(40, shots.length) + index + 1,
              })}
                      className={cn(
                        "block h-3 w-3 rounded-full border",
                        shot.isSuccess
                          ? "border-target-gold/80 bg-target-gold"
                          : "border-fail/60 bg-transparent",
                      )}
                    />
                  ))}
                </div>
              </div>
            </div>
          )}

          {!running && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-background/85 px-4 text-center">
              {error ? (
                <p className="max-w-md text-sm leading-relaxed text-fail">{error}</p>
              ) : loading ? (
                <p className="text-sm text-muted-foreground">
                  {tr("正在載入偵測模型…")}
                </p>
              ) : (
                <>
                  <p className="numeral text-2xl font-semibold leading-none text-target-gold">
                    {totals.success}
                    <span className="ml-1.5 text-xs font-normal text-muted-foreground">
                      {tr("支有效練習 · 今日共 {total} 支", { total: totals.total })}
                    </span>
                  </p>
                  <p className="max-w-lg text-xs leading-relaxed text-muted-foreground">
                    {tr("請將上半身及拉弦手完整入鏡。")}
                  </p>
                </>
              )}
              {!loading && (
                <Button type="button" size="sm" onClick={startCamera}>
                  <Camera className="mr-1.5 h-3.5 w-3.5" />
                  {tr("開啟鏡頭")}
                </Button>
              )}
            </div>
          )}
        </div>

        {/* 其餘控制收埋，撳一下先展開 */}
        <Disclosure
          title={tr("控制與設定")}
          hint={mode === "live" ? tr("即時") : tr("{seconds} 秒", { seconds: delaySeconds })}
          className="hide-in-focus bg-background/40"
        >
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" size="sm" variant={autoOn ? "default" : "outline"} onClick={() => auto.onEnabledChange(!auto.enabled)}>
              <ScanLine className="mr-1.5 h-3.5 w-3.5" />
              {autoOn ? tr("自動數箭：開") : tr("自動數箭：關")}
            </Button>
            <Button type="button" size="sm" variant={showAngles ? "default" : "outline"} onClick={() => setShowAngles(value => !value)}>
              <ScanLine className="mr-1.5 h-3.5 w-3.5" />
              {showAngles ? tr("角度顯示：開") : tr("角度顯示：關")}
            </Button>
          </div>
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-muted-foreground">{tr("延遲秒數")}</span>
              <span className="numeral text-sm text-foreground">
                {tr("{seconds} 秒", { seconds: delaySeconds })}
              </span>
            </div>
            <input
              type="range"
              min={1}
              max={15}
              step={1}
              value={delaySeconds}
              aria-label={tr("延遲秒數")}
              onChange={event => setDelaySeconds(Number(event.target.value))}
              className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-muted accent-target-gold"
            />

            <div className="flex items-center gap-0.5 rounded-full border border-border/70 bg-background/40 p-0.5">
              {(
                [
                  { value: "live", label: tr("即時畫面") },
                  { value: "delay", label: tr("延遲回顧") },
                ] as const
              ).map(option => (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setMode(option.value)}
                  className={cn(
                    "rounded-full px-2.5 py-1 text-xs transition-colors",
                    mode === option.value
                      ? "bg-target-gold text-primary-foreground"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {tr(option.label)}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-border/50 pt-3">
            <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
              {tr("靈敏度")}
              <select
                value={auto.sensitivity}
                aria-label={tr("自動數箭靈敏度")}
                onChange={event => auto.onSensitivityChange(event.target.value as Sensitivity)}
                className="h-7 rounded-md border border-border/60 bg-background/40 px-1.5 text-xs text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring/30"
              >
                {SENSITIVITY_ORDER.map(level => (
                  <option key={level} value={level}>
                    {tr(SENSITIVITY_LABELS[level])}
                  </option>
                ))}
              </select>
            </span>

            <div className="flex items-center gap-1.5">
              <span className="text-xs text-muted-foreground">{tr("量度手側")}</span>
              <div className="flex items-center gap-0.5 rounded-full border border-border/70 bg-background/40 p-0.5">
                {SIDE_OPTIONS.map(option => (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => onSideChange(option.value)}
                    className={cn(
                      "rounded-full px-2.5 py-1 text-xs transition-colors",
                      side === option.value
                        ? "bg-target-gold text-primary-foreground"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {tr(option.label)}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {!auto.ready && (
            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-target-gold/40 bg-target-gold/5 px-3 py-2.5">
              <p className="text-xs leading-relaxed text-foreground">
                {tr("請先選擇關節角度。")}
              </p>
              <Button type="button" size="sm" variant="outline" onClick={auto.onQuickMap}>
                {tr("設定肩／肘／腕")}
              </Button>
            </div>
          )}

          <Disclosure
            title={tr("偵測詳情")}
            hint={
              drawHand
                ? drawHand.zone === "chin"
                  ? tr("在下巴（滿弓）")
                  : drawHand.zone === "behind"
                    ? tr("在頸後（放箭完成）")
                    : tr("其他位置")
                : tr("看不到手")
            }
            className="bg-background/40"
          >
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
              <span className="text-xs text-muted-foreground">{tr("拉弦手")}</span>
              <span
                className={cn(
                  "rounded-full px-2.5 py-1 text-xs font-medium",
                  drawHand?.zone === "chin" && "bg-target-gold text-primary-foreground",
                  drawHand?.zone === "behind" && "bg-success text-white",
                  (!drawHand || drawHand.zone === "other") && "bg-muted text-muted-foreground",
                )}
              >
                {drawHand === null
                  ? tr("看不到手")
                  : drawHand.zone === "chin"
                    ? tr("在下巴（滿弓）")
                    : drawHand.zone === "behind"
                      ? tr("在頸後（放箭完成）")
                      : tr("其他位置")}
              </span>
              {drawHand && (
                <span className="numeral text-xs text-muted-foreground">
                  {tr("頸角度 {angle}° · 下巴距離 {distance} 肩寬", {
                    angle: Math.round(drawHand.neckAngle),
                    distance: drawHand.chinDistance.toFixed(2),
                  })}
                </span>
              )}
              <span className="numeral basis-full text-xs text-muted-foreground">
                {tr("水平位置 {distance} 肩寬", {
                  distance: drawHand ? drawHand.forward.toFixed(2) : "—",
                })}
              </span>
              <span className="basis-full text-xs leading-relaxed text-muted-foreground">
                {tr("下巴滿弓，頸後放箭。")}
              </span>
            </div>

            {showAngles &&
              (joints.length === 0 ? (
                <p className="text-xs leading-relaxed text-muted-foreground">
                  {tr("請先選擇關節角度。")}
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {joints.map(joint => (
                    <AngleChip
                      key={joint.id}
                      label={angleShort(joint.angleId as AngleId)}
                      value={angles[joint.angleId as AngleId] ?? null}
                    />
                  ))}
                </div>
              ))}

            <div className="flex items-center gap-2">
              <span className="text-xs text-muted-foreground">{tr("偵測信心")}</span>
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                <div
                  className={cn(
                    "h-full rounded-full transition-[width] duration-200",
                    confidence >= 0.5 ? "bg-success" : "bg-target-gold",
                  )}
                  style={{ width: `${Math.round(Math.min(1, Math.max(0, confidence)) * 100)}%` }}
                />
              </div>
              <span className="numeral text-xs text-muted-foreground">
                {Math.round(Math.min(1, Math.max(0, confidence)) * 100)}%
              </span>
            </div>
          </Disclosure>
          <p className="text-xs text-muted-foreground">{tr("影像不會上傳。")}</p>
        </Disclosure>

        <Disclosure
          title={tr("錄影（本機）")}
          hint={recorder.recording ? recordingTime(recorder.elapsedSeconds) : recorder.clip ? tr("影片") : undefined}
          className="hide-in-focus bg-background/40"
        >
          <p className="text-xs leading-relaxed text-muted-foreground">
            {tr("錄製即時鏡頭，不含聲音或骨架。每段最多 5 分鐘；離開前請下載。")}
          </p>
          {!recorder.supported && <p className="text-xs text-muted-foreground">{tr("此瀏覽器不支援錄影。")}</p>}
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant={recorder.recording ? "destructive" : "outline"}
              disabled={!recorder.supported || recorder.stopping || (!running && !recorder.recording) || Boolean(recorder.clip && !recorder.downloaded)}
              onClick={() => recorder.recording ? recorder.stop() : recorder.start()}
            >
              {recorder.stopping ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                : recorder.recording ? <Square className="mr-1.5 h-3.5 w-3.5" />
                  : <Circle className="mr-1.5 h-3.5 w-3.5 text-fail" />}
              {recorder.stopping ? tr("正在完成錄影…") : recorder.recording ? tr("停止錄影") : tr("開始錄影")}
            </Button>
            {recorder.clip && (
              <>
                <Button type="button" size="sm" variant="outline" onClick={recorder.download}>
                  <Download className="mr-1.5 h-3.5 w-3.5" />{tr("下載影片")}
                </Button>
              </>
            )}
            {(recorder.clip || recorder.stopping) && (
              <Button type="button" size="sm" variant="ghost" onClick={recorder.clear}>
                <Trash2 className="mr-1.5 h-3.5 w-3.5" />{tr("清除影片")}
              </Button>
            )}
          </div>
          {recorder.clip && (
            <p className="break-all text-xs text-muted-foreground">
              {recorder.clip.filename} · {tr("{size} MB", { size: (recorder.clip.size / 1024 ** 2).toFixed(1) })}
            </p>
          )}
        </Disclosure>

        {running && !frame?.usable && (
          <p className="rounded-xl border border-target-gold/40 bg-target-gold/5 px-3 py-2 text-xs leading-relaxed text-foreground">
            {tr("關節未入鏡，請調整鏡頭。")}
          </p>
        )}

        {unclear && (
          <p className="rounded-xl border border-target-gold/40 bg-target-gold/5 px-3 py-2 text-xs leading-relaxed text-foreground">
            {tr("角度不清楚，未記錄此箭。")}
          </p>
        )}
      </CardContent>
    </Card>
  );
}

function AngleChip({ label, value }: { label: string; value: number | null }) {
  return (
    <div className="rounded-xl border border-border/60 bg-background/40 px-3 py-2">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="numeral text-lg font-semibold text-foreground">
        {value === null ? "—" : `${formatAngle(value)}°`}
      </p>
    </div>
  );
}
