import { useCallback, useEffect, useRef, useState } from "react";

/**
 * 延遲鏡頭（Delay Cam）：畫面緩衝（frame buffer）。
 *
 * 舊做法係 MediaRecorder 分段錄影、再播「最新一段」，結果每段播到尾就會追返上去再跳返，
 * 換段時兩條 <video> 又同時解碼，畫面就卡同跳。
 *
 * 之後改為由鏡頭抽格、每格縮成 ImageBitmap 放入環形緩衝。做法穩定，但每格都係
 * 未壓縮點陣圖，400 像素闊已經用掉大量記憶體，所以延遲畫面一直偏矇。
 *
 * 現在每格先壓成 JPEG（品質 0.72）才入緩衝：同一記憶體可以容納 720 像素闊、
 * 18fps 的畫面，延遲畫面清晰得多；播放時才解碼，每次只解一格。
 * 延遲固定，唔會追返上去，全程只有一個 canvas 喺畫。
 */

export type DelayCamOptions = {
  /** 鏡頭嘅 <video> 元素。 */
  videoRef: React.RefObject<HTMLVideoElement | null>;
  /** 落後幾多秒；改動即時生效。 */
  delaySeconds: number;
  /** 開咗鏡頭就開始抽格。 */
  enabled: boolean;
  /** 目標每秒格數。 */
  fps?: number;
  /** 緩衝畫面嘅最大闊度（像素）。 */
  width?: number;
  /** JPEG 品質（0–1）。 */
  quality?: number;
};

export type DelayCamState = {
  /** 延遲畫面嘅 canvas，由呼叫者放入版面。 */
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  /** 已經有畫面可以顯示。 */
  ready: boolean;
  /** 實際每秒格數。 */
  fps: number;
};

type Frame = {
  blob: Blob;
  at: number;
};

const DEFAULT_FPS = 18;
const DEFAULT_WIDTH = 720;
const DEFAULT_QUALITY = 0.72;
/** 緩衝最多保留幾多格；延遲再長都唔會無限增長。 */
const MAX_FRAMES = 240;
/** 緩衝多留幾秒，方便射手臨時加大延遲。 */
const HEADROOM_SECONDS = 1;
const MIN_FPS = 10;

/** 按延遲秒數決定緩衝格數；抽格 fps 不變，只限制最長保留時間。 */
export function delayFramePlan(fps: number, delaySeconds: number) {
  const effectiveFps = Math.max(MIN_FPS, Math.round(fps));
  const seconds = Math.max(1, delaySeconds) + HEADROOM_SECONDS;
  const maxFrames = Math.min(MAX_FRAMES, Math.max(30, Math.ceil(seconds * effectiveFps)));
  return { effectiveFps, maxFrames, seconds };
}

export function useDelayCam({
  videoRef,
  delaySeconds,
  enabled,
  fps = DEFAULT_FPS,
  width = DEFAULT_WIDTH,
  quality = DEFAULT_QUALITY,
}: DelayCamOptions): DelayCamState {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const framesRef = useRef<Frame[]>([]);
  const busyRef = useRef(false);
  const readyRef = useRef(false);
  const drawnRef = useRef<Frame | null>(null);
  const delayRef = useRef(delaySeconds);
  const [ready, setReady] = useState(false);

  delayRef.current = delaySeconds;

  const plan = delayFramePlan(fps, delaySeconds);
  const effectiveFps = plan.effectiveFps;
  const maxFrames = plan.maxFrames;

  const clearFrames = useCallback(() => {
    framesRef.current = [];
    drawnRef.current = null;
    if (readyRef.current) {
      readyRef.current = false;
      setReady(false);
    }
  }, []);

  // 抽格：每隔 1/fps 秒由鏡頭抽一格，縮細後壓成 JPEG 才入緩衝。
  useEffect(() => {
    if (!enabled) {
      clearFrames();
      return;
    }

    let cancelled = false;
    const scratch = document.createElement("canvas");
    const context = scratch.getContext("2d");

    const grab = async () => {
      const video = videoRef.current;
      if (cancelled || busyRef.current || !context) return;
      if (!video || video.readyState < 2) return;

      const sourceWidth = video.videoWidth;
      const sourceHeight = video.videoHeight;
      if (!sourceWidth || !sourceHeight) return;

      const scale = Math.min(1, width / sourceWidth);
      const frameWidth = Math.max(2, Math.round(sourceWidth * scale));
      const frameHeight = Math.max(2, Math.round(sourceHeight * scale));

      busyRef.current = true;
      try {
        if (scratch.width !== frameWidth || scratch.height !== frameHeight) {
          scratch.width = frameWidth;
          scratch.height = frameHeight;
        }
        context.drawImage(video, 0, 0, frameWidth, frameHeight);
        const blob = await new Promise<Blob | null>(resolve => {
          scratch.toBlob(result => resolve(result), "image/jpeg", quality);
        });
        if (cancelled || !blob) return;

        framesRef.current.push({ blob, at: performance.now() });

        while (framesRef.current.length > maxFrames) {
          framesRef.current.shift();
        }

        if (!readyRef.current) {
          readyRef.current = true;
          setReady(true);
        }
      } catch {
        // 鏡頭未準備好就等下一次，唔需要報錯。
      } finally {
        busyRef.current = false;
      }
    };

    const interval = window.setInterval(() => {
      void grab();
    }, Math.max(30, Math.round(1000 / effectiveFps)));

    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, [enabled, effectiveFps, maxFrames, width, quality, videoRef, clearFrames]);

  // 播放：每格都揀「而家減延遲」嗰一刻嘅緩衝格，所以延遲固定、唔會追返上去。
  // 每次只解一格 JPEG，解碼期間唔會再排隊，避免慢機愈追愈落後。
  useEffect(() => {
    let handle = 0;
    let decoding = false;
    let cancelled = false;

    const render = () => {
      handle = window.requestAnimationFrame(render);

      const canvas = canvasRef.current;
      const frames = framesRef.current;
      if (cancelled || decoding || !canvas || frames.length === 0) return;

      const target = performance.now() - delayRef.current * 1000;
      let pick: Frame | null = null;
      for (let index = frames.length - 1; index >= 0; index -= 1) {
        if (frames[index].at <= target) {
          pick = frames[index];
          break;
        }
      }
      // 緩衝未夠長（例如啱啱開鏡頭）：先播最舊嗰格，唔好黑畫面。
      if (!pick) pick = frames[0];
      if (!pick || drawnRef.current === pick) return;

      const chosen = pick;
      decoding = true;
      void createImageBitmap(chosen.blob)
        .then(bitmap => {
          if (cancelled) {
            bitmap.close();
            return;
          }
          if (canvas.width !== bitmap.width || canvas.height !== bitmap.height) {
            canvas.width = bitmap.width;
            canvas.height = bitmap.height;
          }
          const context = canvas.getContext("2d");
          if (context) {
            context.drawImage(bitmap, 0, 0);
            drawnRef.current = chosen;
          }
          bitmap.close();
        })
        .catch(() => {
          // 解碼失敗就跳過該格，下一格再試。
        })
        .finally(() => {
          decoding = false;
        });
    };

    handle = window.requestAnimationFrame(render);
    return () => {
      cancelled = true;
      window.cancelAnimationFrame(handle);
    };
  }, []);

  // 延遲改細：即刻清走多餘嘅舊格，唔好留住唔用嘅記憶體。
  useEffect(() => {
    const keepFrom = performance.now() - (delaySeconds + HEADROOM_SECONDS) * 1000;
    while (framesRef.current.length > 0 && framesRef.current[0].at < keepFrom) {
      framesRef.current.shift();
    }
  }, [delaySeconds]);

  // 卸載：釋放所有緩衝格。
  useEffect(() => () => clearFrames(), [clearFrames]);

  return { canvasRef, ready, fps: effectiveFps };
}
