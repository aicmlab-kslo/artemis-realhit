export const CAMERA_RECORDING_MAX_MS = 5 * 60 * 1000;
export const CAMERA_RECORDING_MAX_BYTES = 192 * 1024 * 1024;
/** 720p 的預設位元率；1080p 會自動提高，見 cameraRecordingBitrate()。 */
export const CAMERA_RECORDING_BITRATE = 5_000_000;

/**
 * 按鏡頭實際解像度決定位元率：1080p 用 8 Mbps，720p 用 5 Mbps，
 * 更低解像度用 2.5 Mbps。舊值 1.5 Mbps 在 1080p 會嚴重起格。
 */
export function cameraRecordingBitrate(track?: MediaStreamTrack | null): number {
  const settings = track?.getSettings?.() ?? {};
  const pixels = (settings.width ?? 0) * (settings.height ?? 0);
  if (pixels >= 1_800_000) return 8_000_000;
  if (pixels >= 800_000) return CAMERA_RECORDING_BITRATE;
  if (pixels > 0) return 2_500_000;
  return CAMERA_RECORDING_BITRATE;
}
// Reserve 4 MiB for native final data/container metadata, without slicing chunks.
const STOP_AT_BYTES = CAMERA_RECORDING_MAX_BYTES - 4 * 1024 * 1024;
const STOP_RETRY_MS = 5_000;

export type CameraRecordingIssue =
  | null
  | "unsupported"
  | "notReady"
  | "failed"
  | "limit"
  | "alreadyPending"
  | "download";

export type CameraRecordingClip = {
  url: string;
  filename: string;
  size: number;
  durationSeconds: number;
};

export type CameraRecordingState = {
  supported: boolean;
  recording: boolean;
  stopping: boolean;
  elapsedSeconds: number;
  clip: CameraRecordingClip | null;
  /** Only means that an anchor download was triggered, not that a file was saved. */
  downloaded: boolean;
  issue: CameraRecordingIssue;
};

/** Small structural interface so the controller also runs with a fake in Node. */
export interface CameraMediaRecorder {
  readonly state: RecordingState;
  readonly mimeType: string;
  ondataavailable: ((event: { data: Blob }) => void) | null;
  onstop: (() => void) | null;
  onerror: (() => void) | null;
  start(timeslice?: number): void;
  stop(): void;
}

export interface CameraMediaRecorderConstructor {
  new (stream: MediaStream, options: MediaRecorderOptions): CameraMediaRecorder;
  isTypeSupported(mimeType: string): boolean;
}

export type CameraRecorderEnvironment = {
  MediaRecorder: CameraMediaRecorderConstructor | null;
  /** Shares only the original video tracks; never clones or stops camera tracks. */
  videoStream: (tracks: MediaStreamTrack[]) => MediaStream;
  createObjectURL: (blob: Blob) => string;
  revokeObjectURL: (url: string) => void;
  triggerDownload: (url: string, filename: string) => void;
  now: () => number;
  date: () => Date;
  setTimeout: (
    callback: () => void,
    milliseconds: number
  ) => ReturnType<typeof setTimeout>;
  clearTimeout: (handle: ReturnType<typeof setTimeout>) => void;
  setInterval: (
    callback: () => void,
    milliseconds: number
  ) => ReturnType<typeof setInterval>;
  clearInterval: (handle: ReturnType<typeof setInterval>) => void;
};

// MP4 first also covers Safari without brittle user-agent detection.
export function cameraRecordingMimeTypes(
  Recorder: CameraMediaRecorderConstructor | null
): string[] {
  if (!Recorder || typeof Recorder.isTypeSupported !== "function") return [];
  return ["video/mp4", "video/webm;codecs=vp8", "video/webm"].filter(type => {
    try {
      return Recorder.isTypeSupported(type);
    } catch {
      return false;
    }
  });
}

export function cameraRecordingExtension(
  mimeType: string
): "mp4" | "webm" | null {
  const container = mimeType.split(";", 1)[0].trim().toLowerCase();
  if (container === "video/mp4") return "mp4";
  if (container === "video/webm") return "webm";
  return null;
}

export function cameraRecordingFilename(date: Date, mimeType: string): string {
  const extension = cameraRecordingExtension(mimeType);
  if (!extension) throw new Error("Unknown recording container");
  const pad = (value: number, width = 2) => String(value).padStart(width, "0");
  return `Artemis-RealHit-${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}-${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}-${pad(date.getMilliseconds(), 3)}.${extension}`;
}

/** Standard local Blob URL + anchor download. No upload or save-completion claim. */
export function triggerCameraRecordingDownload(
  url: string,
  filename: string
): void {
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.style.display = "none";
  document.body.appendChild(anchor);
  try {
    anchor.click();
  } finally {
    anchor.remove();
  }
}

function browserEnvironment(): CameraRecorderEnvironment {
  return {
    MediaRecorder:
      typeof MediaRecorder === "undefined"
        ? null
        : (MediaRecorder as unknown as CameraMediaRecorderConstructor),
    videoStream: tracks => new MediaStream(tracks),
    createObjectURL: blob => URL.createObjectURL(blob),
    revokeObjectURL: url => URL.revokeObjectURL(url),
    triggerDownload: triggerCameraRecordingDownload,
    now: () => performance.now(),
    date: () => new Date(),
    setTimeout: (callback, ms) => setTimeout(callback, ms),
    clearTimeout: handle => clearTimeout(handle),
    setInterval: (callback, ms) => setInterval(callback, ms),
    clearInterval: handle => clearInterval(handle),
  };
}

type Session = {
  recorder: CameraMediaRecorder;
  source: MediaStream;
  tracks: MediaStreamTrack[];
  chunks: Blob[];
  bytes: number;
  overflowed: boolean;
  mimeType: string;
  requestedMimeType: string;
  startedAt: number;
  date: Date;
  stoppedAt: number | null;
  stopRequested: boolean;
  limitTimer: ReturnType<typeof setTimeout> | null;
  stopTimer: ReturnType<typeof setTimeout> | null;
  tickTimer: ReturnType<typeof setInterval> | null;
  onEnded: () => void;
};

/**
 * One recorder, one bounded clip and one URL. Finalize on `stop`, after the final
 * `dataavailable` (MDN: /Web/API/MediaRecorder/stop). Chunk times are not clocks:
 * https://developer.mozilla.org/en-US/docs/Web/API/MediaRecorder/dataavailable_event
 * Browsers may delay timers/chunks in the background; their internal buffers
 * cannot be capped by JS. Never slice encoded chunks to meet the retained cap.
 */
export function createCameraRecorderController(
  overrides: Partial<CameraRecorderEnvironment> = {}
) {
  const env = { ...browserEnvironment(), ...overrides };
  const mimeTypes = cameraRecordingMimeTypes(env.MediaRecorder);
  let state: CameraRecordingState = {
    supported: mimeTypes.length > 0,
    recording: false,
    stopping: false,
    elapsedSeconds: 0,
    clip: null,
    downloaded: false,
    issue: null,
  };
  let source: MediaStream | null = null;
  let running = false;
  let active: Session | null = null;
  let disposed = false;
  const listeners = new Set<() => void>();

  function publish(patch: Partial<CameraRecordingState>) {
    if (disposed) return;
    state = { ...state, ...patch };
    listeners.forEach(listener => listener());
  }

  const current = (session: Session) => !disposed && active === session;
  const duration = (session: Session) =>
    Math.min(
      CAMERA_RECORDING_MAX_MS,
      Math.max(0, (session.stoppedAt ?? env.now()) - session.startedAt)
    ) / 1000;

  function clearCaptureTimers(session: Session) {
    if (session.limitTimer !== null) env.clearTimeout(session.limitTimer);
    if (session.tickTimer !== null) env.clearInterval(session.tickTimer);
    session.limitTimer = null;
    session.tickTimer = null;
  }

  function detach(session: Session) {
    clearCaptureTimers(session);
    if (session.stopTimer !== null) env.clearTimeout(session.stopTimer);
    session.stopTimer = null;
    session.tracks.forEach(track =>
      track.removeEventListener("ended", session.onEnded)
    );
    session.source.removeEventListener("inactive", session.onEnded);
    session.recorder.ondataavailable = null;
    session.recorder.onstop = null;
    session.recorder.onerror = null;
  }

  function revokeClip() {
    if (state.clip) env.revokeObjectURL(state.clip.url);
  }

  function finish(session: Session) {
    if (!current(session)) return;
    const seconds = duration(session);
    detach(session);
    active = null;
    let clip: CameraRecordingClip | null = null;
    let issue = session.overflowed ? ("failed" as const) : state.issue;
    try {
      // Actual chunk MIME is authoritative; then the recorder's actual MIME.
      const mimeType =
        session.mimeType ||
        session.recorder.mimeType ||
        session.requestedMimeType;
      if (!session.overflowed && session.bytes > 0) {
        const filename = cameraRecordingFilename(session.date, mimeType);
        const blob = new Blob(session.chunks, { type: mimeType });
        clip = {
          url: env.createObjectURL(blob),
          filename,
          size: blob.size,
          durationSeconds: seconds,
        };
      } else if (issue !== "limit") {
        issue = "failed";
      }
    } catch {
      issue = "failed";
    }
    session.chunks = [];
    session.bytes = 0;
    publish({
      recording: false,
      stopping: false,
      elapsedSeconds: seconds,
      clip,
      downloaded: false,
      issue,
    });
  }

  function stopSession(session: Session, issue?: "limit" | "failed") {
    if (!current(session)) return;
    if (issue) publish({ issue });
    if (session.stopRequested) return;
    session.stopRequested = true;
    session.stoppedAt = env.now();
    clearCaptureTimers(session);
    publish({
      recording: false,
      stopping: true,
      elapsedSeconds: duration(session),
    });
    // Keep all callbacks until onstop, even if the native recorder already went
    // inactive because its tracks ended. Its final chunk is still queued.
    // A retry may recover a transient stop failure, but time alone never proves
    // final data arrived. Hold one bounded session until native stop or clear().
    session.stopTimer = env.setTimeout(() => {
      session.stopTimer = null;
      if (!current(session)) return;
      try {
        if (session.recorder.state !== "inactive") session.recorder.stop();
      } catch {
        publish({ issue: "failed" });
      }
    }, STOP_RETRY_MS);
    try {
      if (session.recorder.state !== "inactive") session.recorder.stop();
    } catch {
      publish({ issue: "failed" });
      // Retain queued final data; clear() explicitly cancels a pending stop.
    }
  }

  function discardActive() {
    const session = active;
    if (!session) return;
    active = null;
    detach(session);
    session.chunks = [];
    session.bytes = 0;
    try {
      if (session.recorder.state !== "inactive") session.recorder.stop();
    } catch {
      // Cleanup must not touch the camera tracks or propagate recorder errors.
    }
  }

  function setCamera(stream: MediaStream | null, isRunning: boolean) {
    if (disposed) return;
    source = stream;
    running = isRunning;
    if (active && (!running || active.source !== stream)) stopSession(active);
  }

  function start() {
    if (disposed || active) return;
    if (state.clip && !state.downloaded) {
      publish({ issue: "alreadyPending" });
      return;
    }
    if (!state.supported || !env.MediaRecorder) {
      publish({ issue: "unsupported" });
      return;
    }
    const camera = source;
    const tracks = camera?.getVideoTracks() ?? [];
    if (
      !running ||
      !camera ||
      !camera.active ||
      tracks.length === 0 ||
      tracks.some(track => track.readyState !== "live")
    ) {
      publish({ issue: "notReady" });
      return;
    }

    let video: MediaStream;
    try {
      video = env.videoStream(tracks);
    } catch {
      publish({ issue: "failed" });
      return;
    }
    // A claimed supported container can still fail to initialize (MDN:
    // https://developer.mozilla.org/en-US/docs/Web/API/MediaRecorder/isTypeSupported_static).
    // Try the other supported containers without requesting/changing the camera.
    for (const mimeType of mimeTypes) {
      let session: Session | null = null;
      try {
        const recorder = new env.MediaRecorder(video, {
          mimeType,
          videoBitsPerSecond: cameraRecordingBitrate(tracks[0]),
        });
        session = {
          recorder,
          source: camera,
          tracks,
          chunks: [],
          bytes: 0,
          overflowed: false,
          mimeType: "",
          requestedMimeType: mimeType,
          startedAt: env.now(),
          date: env.date(),
          stoppedAt: null,
          stopRequested: false,
          limitTimer: null,
          stopTimer: null,
          tickTimer: null,
          onEnded: () => {},
        };
        const candidate = session;
        active = candidate;
        candidate.onEnded = () => stopSession(candidate);
        recorder.ondataavailable = event => {
          if (
            !current(candidate) ||
            candidate.overflowed ||
            event.data.size === 0
          )
            return;
          if (event.data.type && !candidate.mimeType)
            candidate.mimeType = event.data.type;
          if (candidate.bytes + event.data.size > CAMERA_RECORDING_MAX_BYTES) {
            // Missing any encoded chunk invalidates the entire clip, including
            // later small final chunks. Release retained data immediately.
            candidate.overflowed = true;
            candidate.chunks = [];
            candidate.bytes = 0;
            stopSession(candidate, "failed");
            return;
          }
          candidate.chunks.push(event.data);
          candidate.bytes += event.data.size;
          // Bound list overhead even if an implementation emits tiny chunks.
          if (candidate.chunks.length >= 64)
            candidate.chunks = [new Blob(candidate.chunks)];
          if (
            candidate.bytes >= STOP_AT_BYTES ||
            env.now() - candidate.startedAt >= CAMERA_RECORDING_MAX_MS
          ) {
            stopSession(candidate, "limit");
          }
        };
        recorder.onstop = () => finish(candidate);
        recorder.onerror = () => stopSession(candidate, "failed");
        tracks.forEach(track =>
          track.addEventListener("ended", candidate.onEnded)
        );
        camera.addEventListener("inactive", candidate.onEnded);
        recorder.start(1000);
        if (!current(candidate)) return;
        // Only a successful start may replace a previously downloaded clip.
        revokeClip();
        publish({
          recording: true,
          stopping: false,
          elapsedSeconds: 0,
          clip: null,
          downloaded: false,
          issue: null,
        });
        candidate.limitTimer = env.setTimeout(
          () => stopSession(candidate, "limit"),
          CAMERA_RECORDING_MAX_MS
        );
        candidate.tickTimer = env.setInterval(() => {
          if (!current(candidate) || candidate.stopRequested) return;
          if (
            tracks.some(track => track.readyState === "ended") ||
            !camera.active
          ) {
            stopSession(candidate);
          } else if (
            env.now() - candidate.startedAt >=
            CAMERA_RECORDING_MAX_MS
          ) {
            stopSession(candidate, "limit");
          } else {
            publish({ elapsedSeconds: duration(candidate) });
          }
        }, 250);
        return;
      } catch {
        if (session) {
          if (active === session) active = null;
          detach(session);
          session.chunks = [];
          try {
            if (session.recorder.state !== "inactive") session.recorder.stop();
          } catch {
            /* Never stop the source tracks. */
          }
        }
      }
    }
    publish({ recording: false, stopping: false, issue: "failed" });
  }

  function stop() {
    if (active) stopSession(active);
  }

  function download() {
    if (disposed || !state.clip) return;
    try {
      env.triggerDownload(state.clip.url, state.clip.filename);
      publish({
        downloaded: true,
        issue:
          state.issue === "download" || state.issue === "alreadyPending"
            ? null
            : state.issue,
      });
    } catch {
      publish({ issue: "download" });
    }
  }

  /** Explicit discard. Camera stop / stream change call stop(), not clear(). */
  function clear() {
    if (disposed) return;
    discardActive();
    revokeClip();
    publish({
      recording: false,
      stopping: false,
      elapsedSeconds: 0,
      clip: null,
      downloaded: false,
      issue: null,
    });
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    listeners.clear();
    discardActive();
    revokeClip();
    source = null;
    state = {
      ...state,
      recording: false,
      stopping: false,
      clip: null,
      downloaded: false,
    };
  }

  return {
    getSnapshot: () => state,
    subscribe: (listener: () => void) => {
      if (!disposed) listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    setCamera,
    start,
    stop,
    download,
    clear,
    dispose,
  };
}

export type CameraRecorderController = ReturnType<
  typeof createCameraRecorderController
>;
