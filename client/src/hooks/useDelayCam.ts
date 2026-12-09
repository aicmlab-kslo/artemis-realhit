import { useCallback, useEffect, useRef, useState } from "react";

/**
 * 延遲鏡頭（Delay Cam）：畫面緩衝（frame buffer）。
 *
 * 舊做法係 MediaRecorder 分段錄影、再播「最新一段」，結果每段播到尾就會追返上去再跳返，
 * 換段時兩條 <video> 又同時解碼，畫面就卡同跳。
 *
 * 新做法：由鏡頭抽格，每格縮細成 ImageBitmap 放入環形緩衝（唔經 JPEG 編碼，所以唔會慢）；
 * 播放時每一格都攞「而家減延遲秒數」嗰一刻嘅緩衝格。延遲固定，唔會追返上去，
 * 全程只有一個 canvas 喺畫。
 *
 * 記憶體：每格闊度固定，總格數有上限；延遲越長，每秒格數自動調低，
 * 保證緩衝唔會爆（iPad 都夠用）。
 */

export type DelayCamOptions = {
  /** 鏡頭嘅 <video> 元素。 */
  videoRef: React.RefObject<HTMLVideoElement | null>;
  /** 落後幾多秒；改動即時生效。 */
  delaySeconds: number;
  /** 開咗鏡頭就開始抽格。 */
  enabled: boolean;
  /** 目標每秒格數（會按記憶體上限自動下調）。 */
  fps?: number;
  /** 緩衝畫面嘅最大闊度（像素）。 */
  width?: number;
};

export type DelayCamState = {
  /** 延遲畫面嘅 canvas，由呼叫者放入版面。 */
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  /** 已經有畫面可以顯示。 */
  ready: boolean;
  /** 實際每秒格數（可能低過目標）。 */
  fps: number;
};

type Frame = {
  bitmap: ImageBitmap;
  at: number;
};

const DEFAULT_FPS = 18;
const DEFAULT_WIDTH = 400;
/** 緩衝總記憶體上限（bytes）。畫面愈大，格數愈少。 */
const MEMORY_BUDGET = 45 * 1024 * 1024;
/** 緩衝多留幾秒，方便射手臨時加大延遲。 */
const HEADROOM_SECONDS = 1;
const MIN_FPS = 10;

function framePlan(width: number, fps: number, delaySeconds: number) {
  const seconds = Math.max(1, delaySeconds) + HEADROOM_SECONDS;
  const frameBytes = width * Math.round(width * 0.75) * 4;
  const maxFrames = Math.max(30, Math.floor(MEMORY_BUDGET / frameBytes));
  const effectiveFps = Math.max(MIN_FPS, Math.min(fps, Math.floor(maxFrames / seconds)));
  return { effectiveFps, frameBytes, maxFrames, seconds };
}

export function useDelayCam({
  videoRef,
  delaySeconds,
  enabled,
  fps = DEFAULT_FPS,
  width = DEFAULT_WIDTH,
}: DelayCamOptions): DelayCamState {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const framesRef = useRef<Frame[]>([]);
  const busyRef = useRef(false);
  const readyRef = useRef(false);
  const drawnRef = useRef<Frame | null>(null);
  const delayRef = useRef(delaySeconds);
  const [ready, setReady] = useState(false);

  delayRef.current = delaySeconds;

  const plan = framePlan(width, fps, delaySeconds);
  const effectiveFps = plan.effectiveFps;
  const maxFrames = plan.maxFrames;

  const clearFrames = useCallback(() => {
    framesRef.current.forEach(frame => frame.bitmap.close());
    framesRef.current = [];
    drawnRef.current = null;
    if (readyRef.current) {
      readyRef.current = false;
      setReady(false);
    }
  }, []);

  // 抽格：每隔 1/fps 秒由鏡頭抽一格，縮細之後直接轉成 ImageBitmap（唔經編碼）。
  useEffect(() => {
    if (!enabled) {
      clearFrames();
      return;
    }

    let cancelled = false;

    const grab = async () => {
      const video = videoRef.current;
      if (cancelled || busyRef.current) return;
      if (!video || video.readyState < 2) return;

      const sourceWidth = video.videoWidth;
      const sourceHeight = video.videoHeight;
      if (!sourceWidth || !sourceHeight) return;

      const scale = Math.min(1, width / sourceWidth);
      const frameWidth = Math.max(2, Math.round(sourceWidth * scale));
      const frameHeight = Math.max(2, Math.round(sourceHeight * scale));

      busyRef.current = true;
      try {
        const bitmap = await createImageBitmap(video, {
          resizeWidth: frameWidth,
          resizeHeight: frameHeight,
          resizeQuality: "low",
        });
        if (cancelled) {
          bitmap.close();
          return;
        }

        framesRef.current.push({ bitmap, at: performance.now() });

        while (framesRef.current.length > maxFrames) {
          const dropped = framesRef.current.shift();
          if (dropped) dropped.bitmap.close();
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
  }, [enabled, effectiveFps, maxFrames, width, videoRef, clearFrames]);

  // 播放：每格都揀「而家減延遲」嗰一刻嘅緩衝格，所以延遲固定、唔會追返上去。
  useEffect(() => {
    let handle = 0;

    const render = () => {
      handle = window.requestAnimationFrame(render);

      const canvas = canvasRef.current;
      const frames = framesRef.current;
      if (!canvas || frames.length === 0) return;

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

      const { bitmap } = pick;
      if (canvas.width !== bitmap.width || canvas.height !== bitmap.height) {
        canvas.width = bitmap.width;
        canvas.height = bitmap.height;
      }
      const context = canvas.getContext("2d");
      if (!context) return;
      context.drawImage(bitmap, 0, 0);
      drawnRef.current = pick;
    };

    handle = window.requestAnimationFrame(render);
    return () => window.cancelAnimationFrame(handle);
  }, []);

  // 延遲改細：即刻清走多餘嘅舊格，唔好留住唔用嘅記憶體。
  useEffect(() => {
    const keepFrom = performance.now() - (delaySeconds + HEADROOM_SECONDS) * 1000;
    while (framesRef.current.length > 0 && framesRef.current[0].at < keepFrom) {
      const dropped = framesRef.current.shift();
      if (dropped) dropped.bitmap.close();
    }
  }, [delaySeconds]);

  // 卸載：釋放所有緩衝格。
  useEffect(() => () => clearFrames(), [clearFrames]);

  return { canvasRef, ready, fps: effectiveFps };
}
