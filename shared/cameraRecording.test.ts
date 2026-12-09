import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  CAMERA_RECORDING_BITRATE,
  CAMERA_RECORDING_MAX_BYTES,
  CAMERA_RECORDING_MAX_MS,
  cameraRecordingExtension,
  cameraRecordingMimeTypes,
  cameraRecordingBitrate,
  createCameraRecorderController,
  triggerCameraRecordingDownload,
  type CameraMediaRecorder,
  type CameraRecorderController,
} from "../client/src/lib/cameraRecorder";

class FakeTrack extends EventTarget {
  readyState: MediaStreamTrackState = "live";
  constructor(readonly kind = "video") {
    super();
  }
  // Native track.stop() does not fire ended; the controller must poll or receive
  // the parent's running / stream change as well as handling external ended.
  stop = vi.fn(() => {
    this.readyState = "ended";
  });
  end() {
    this.readyState = "ended";
    this.dispatchEvent(new Event("ended"));
  }
}

class FakeStream extends EventTarget {
  constructor(readonly tracks: FakeTrack[]) {
    super();
  }
  get active() {
    return this.tracks.some(track => track.readyState === "live");
  }
  getVideoTracks() {
    return this.tracks.filter(
      track => track.kind === "video"
    ) as unknown as MediaStreamTrack[];
  }
  getTracks() {
    return this.tracks as unknown as MediaStreamTrack[];
  }
  asMediaStream() {
    return this as unknown as MediaStream;
  }
}

class FakeMediaRecorder implements CameraMediaRecorder {
  static supported = new Set([
    "video/mp4",
    "video/webm;codecs=vp8",
    "video/webm",
  ]);
  static constructorFailures = new Set<string>();
  static startFails = false;
  static actualMime: string | null = null;
  static instances: FakeMediaRecorder[] = [];
  static isTypeSupported(mime: string) {
    return this.supported.has(mime);
  }
  state: RecordingState = "inactive";
  readonly mimeType: string;
  ondataavailable: ((event: { data: Blob }) => void) | null = null;
  onstop: (() => void) | null = null;
  onerror: (() => void) | null = null;
  stopThrows = false;
  constructor(
    readonly stream: MediaStream,
    readonly options: MediaRecorderOptions
  ) {
    if (FakeMediaRecorder.constructorFailures.has(options.mimeType!))
      throw new Error("init failed");
    this.mimeType = FakeMediaRecorder.actualMime ?? options.mimeType!;
    FakeMediaRecorder.instances.push(this);
  }
  start = vi.fn((_timeslice?: number) => {
    if (FakeMediaRecorder.startFails) throw new Error("start failed");
    this.state = "recording";
  });
  stop = vi.fn(() => {
    if (this.stopThrows) throw new Error("stop failed");
    if (this.state === "inactive") throw new Error("already inactive");
    this.state = "inactive";
    // Final data and stop are queued, deliberately not emitted here.
  });
  data(contents: string | Blob, type = this.mimeType) {
    this.ondataavailable?.({
      data:
        contents instanceof Blob ? contents : new Blob([contents], { type }),
    });
  }
  flushStop(last = "") {
    this.state = "inactive";
    if (last) this.data(last);
    this.onstop?.();
  }
  error() {
    this.onerror?.();
  }
}

const controllers: CameraRecorderController[] = [];
function fixture() {
  const video = new FakeTrack();
  const audio = new FakeTrack("audio");
  const stream = new FakeStream([video, audio]);
  const urls = new Map<string, Blob>();
  let nextUrl = 0;
  const createObjectURL = vi.fn((blob: Blob) => {
    const url = `blob:test-${++nextUrl}`;
    urls.set(url, blob);
    return url;
  });
  const revokeObjectURL = vi.fn((url: string) => {
    urls.delete(url);
  });
  const triggerDownload = vi.fn((_url: string, _filename: string) => {});
  const videoStream = vi.fn((tracks: MediaStreamTrack[]) =>
    new FakeStream(tracks as unknown as FakeTrack[]).asMediaStream()
  );
  const controller = createCameraRecorderController({
    MediaRecorder: FakeMediaRecorder,
    videoStream,
    createObjectURL,
    revokeObjectURL,
    triggerDownload,
    now: () => Date.now(),
    date: () => new Date(2026, 11, 9, 8, 45, 18, 123),
  });
  controllers.push(controller);
  controller.setCamera(stream.asMediaStream(), true);
  return {
    controller,
    video,
    audio,
    stream,
    urls,
    createObjectURL,
    revokeObjectURL,
    triggerDownload,
    videoStream,
    recorder: () => FakeMediaRecorder.instances.at(-1)!,
    clipBlob: () => urls.get(controller.getSnapshot().clip!.url)!,
  };
}

beforeEach(() => {
  vi.useFakeTimers();
  FakeMediaRecorder.supported = new Set([
    "video/mp4",
    "video/webm;codecs=vp8",
    "video/webm",
  ]);
  FakeMediaRecorder.constructorFailures.clear();
  FakeMediaRecorder.startFails = false;
  FakeMediaRecorder.actualMime = null;
  FakeMediaRecorder.instances = [];
});
afterEach(() => {
  controllers.splice(0).forEach(controller => controller.dispose());
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("raw camera recording MIME and startup", () => {
  it.each([
    [["video/mp4", "video/webm;codecs=vp8", "video/webm"], "video/mp4", "mp4"],
    [["video/webm;codecs=vp8", "video/webm"], "video/webm;codecs=vp8", "webm"],
    [["video/webm"], "video/webm", "webm"],
  ])(
    "chooses supported MP4 then VP8/WebM: %s",
    (supported, mime, extension) => {
      FakeMediaRecorder.supported = new Set(supported as string[]);
      const f = fixture();
      f.controller.start();
      expect(f.recorder().options).toEqual({
        mimeType: mime,
        videoBitsPerSecond: CAMERA_RECORDING_BITRATE,
      });
      expect(f.recorder().start).toHaveBeenCalledWith(1000);
      f.controller.stop();
      f.recorder().flushStop("video");
      expect(f.controller.getSnapshot().clip?.filename).toBe(
        `Artemis-RealHit-20261209-084518-123.${extension}`
      );
      expect(f.clipBlob().type).toBe(mime);
    }
  );

  it("uses actual chunk MIME, not the requested type, for the file", () => {
    const f = fixture();
    f.controller.start();
    f.recorder().data("actual", "video/webm;codecs=vp8");
    f.controller.stop();
    f.recorder().flushStop();
    expect(f.controller.getSnapshot().clip?.filename.endsWith(".webm")).toBe(
      true
    );
    expect(f.clipBlob().type).toBe("video/webm;codecs=vp8");
    expect(cameraRecordingExtension(" VIDEO/MP4 ; codecs=avc1")).toBe("mp4");
    expect(cameraRecordingExtension("application/octet-stream")).toBeNull();
  });

  it("falls back to actual recorder MIME when chunk MIME is empty", () => {
    FakeMediaRecorder.actualMime = "video/webm";
    const f = fixture();
    f.controller.start();
    f.recorder().data(new Blob(["data"]));
    f.controller.stop();
    f.recorder().flushStop();
    expect(f.controller.getSnapshot().clip?.filename.endsWith(".webm")).toBe(
      true
    );
    expect(f.clipBlob().type).toBe("video/webm");
  });

  it("shares only camera video tracks without stopping or requesting the camera", () => {
    const f = fixture();
    f.controller.start();
    expect(f.videoStream).toHaveBeenCalledWith([f.video]);
    expect(f.recorder().stream.getTracks()).toEqual([f.video]);
    expect(f.recorder().stream).not.toBe(f.stream.asMediaStream());
    f.controller.stop();
    f.recorder().flushStop("data");
    f.controller.dispose();
    expect(f.video.stop).not.toHaveBeenCalled();
    expect(f.audio.stop).not.toHaveBeenCalled();
  });

  it("reports unsupported when no MediaRecorder or supported MIME exists", () => {
    expect(cameraRecordingMimeTypes(null)).toEqual([]);
    expect(
      cameraRecordingMimeTypes({
        isTypeSupported: () => {
          throw new Error();
        },
      } as unknown as typeof FakeMediaRecorder)
    ).toEqual([]);
    FakeMediaRecorder.supported.clear();
    const f = fixture();
    f.controller.start();
    expect(f.controller.getSnapshot()).toMatchObject({
      supported: false,
      recording: false,
      issue: "unsupported",
    });
    expect(FakeMediaRecorder.instances).toHaveLength(0);
    expect(f.video.stop).not.toHaveBeenCalled();
  });

  it.each(["missing", "notRunning", "ended", "noVideo"])(
    "reports notReady for %s without initialization",
    reason => {
      const f = fixture();
      if (reason === "missing") f.controller.setCamera(null, true);
      if (reason === "notRunning")
        f.controller.setCamera(f.stream.asMediaStream(), false);
      if (reason === "ended") f.video.readyState = "ended";
      if (reason === "noVideo")
        f.controller.setCamera(new FakeStream([f.audio]).asMediaStream(), true);
      f.controller.start();
      expect(f.controller.getSnapshot().issue).toBe("notReady");
      expect(FakeMediaRecorder.instances).toHaveLength(0);
    }
  );

  it("does not start duplicate recorders while recording or stopping", () => {
    const f = fixture();
    f.controller.start();
    f.controller.start();
    f.controller.stop();
    f.controller.start();
    expect(FakeMediaRecorder.instances).toHaveLength(1);
    expect(f.recorder().start).toHaveBeenCalledTimes(1);
    expect(f.controller.getSnapshot()).toMatchObject({
      recording: false,
      stopping: true,
    });
  });

  it("tries another supported format when initialization fails", () => {
    FakeMediaRecorder.constructorFailures.add("video/mp4");
    const f = fixture();
    f.controller.start();
    expect(f.recorder().options.mimeType).toBe("video/webm;codecs=vp8");
    expect(f.controller.getSnapshot().recording).toBe(true);
    expect(f.video.stop).not.toHaveBeenCalled();
  });

  it.each(["constructor", "start"])(
    "contains %s failures, removes listeners and leaves camera live",
    failure => {
      if (failure === "constructor")
        FakeMediaRecorder.constructorFailures = new Set(
          FakeMediaRecorder.supported
        );
      else FakeMediaRecorder.startFails = true;
      const f = fixture();
      const add = vi.spyOn(f.video, "addEventListener");
      const remove = vi.spyOn(f.video, "removeEventListener");
      f.controller.start();
      expect(f.controller.getSnapshot()).toMatchObject({
        recording: false,
        stopping: false,
        issue: "failed",
      });
      expect(f.video.readyState).toBe("live");
      expect(f.video.stop).not.toHaveBeenCalled();
      expect(remove.mock.calls.length).toBe(add.mock.calls.length);
      expect(vi.getTimerCount()).toBe(0);
      for (const recorder of FakeMediaRecorder.instances) {
        expect(recorder.ondataavailable).toBeNull();
        expect(recorder.onstop).toBeNull();
        expect(recorder.onerror).toBeNull();
      }
    }
  );
});

describe("stop, source lifetime and bounded recordings", () => {
  it("stop is idempotent and finalizes only after the last chunk", async () => {
    const f = fixture();
    f.controller.start();
    f.recorder().data("first-");
    vi.advanceTimersByTime(1_250);
    f.controller.stop();
    f.controller.stop();
    expect(f.recorder().stop).toHaveBeenCalledTimes(1);
    expect(f.controller.getSnapshot()).toMatchObject({
      recording: false,
      stopping: true,
      clip: null,
    });
    vi.advanceTimersByTime(1_000);
    f.recorder().flushStop("last");
    expect(await f.clipBlob().text()).toBe("first-last");
    expect(f.controller.getSnapshot()).toMatchObject({
      stopping: false,
      elapsedSeconds: 1.25,
    });
    expect(f.controller.getSnapshot().clip?.durationSeconds).toBe(1.25);
    f.controller.stop();
    expect(f.recorder().stop).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);
  });

  it.each([
    "cameraOff",
    "streamSwitch",
    "trackEnded",
    "nativeTrackStop",
    "inactive",
  ])("finalizes and retains data on %s", reason => {
    const f = fixture();
    f.controller.start();
    f.recorder().data("first");
    if (reason === "cameraOff") f.controller.setCamera(null, false);
    if (reason === "streamSwitch")
      f.controller.setCamera(
        new FakeStream([new FakeTrack()]).asMediaStream(),
        true
      );
    if (reason === "trackEnded") f.video.end();
    if (reason === "nativeTrackStop") {
      f.video.stop();
      vi.advanceTimersByTime(250);
    }
    if (reason === "inactive") f.stream.dispatchEvent(new Event("inactive"));
    expect(f.controller.getSnapshot().stopping).toBe(true);
    f.recorder().flushStop("last");
    expect(f.controller.getSnapshot().clip?.size).toBe(9);
    expect(f.controller.getSnapshot().downloaded).toBe(false);
    f.controller.setCamera(null, false);
    expect(f.controller.getSnapshot().clip?.size).toBe(9);
    if (reason !== "nativeTrackStop")
      expect(f.video.stop).not.toHaveBeenCalled();
    expect(f.audio.stop).not.toHaveBeenCalled();
  });

  it("keeps the queued final chunk when a native ended recorder is already inactive", () => {
    const f = fixture();
    f.controller.start();
    f.recorder().state = "inactive";
    f.video.end();
    expect(f.recorder().stop).not.toHaveBeenCalled();
    f.recorder().flushStop("final");
    expect(f.controller.getSnapshot().clip?.size).toBe(5);
    expect(f.controller.getSnapshot().stopping).toBe(false);
  });

  it("handles a native stop without an explicit controller stop", () => {
    const f = fixture();
    f.controller.start();
    vi.advanceTimersByTime(500);
    f.recorder().flushStop("natural");
    expect(f.controller.getSnapshot()).toMatchObject({
      recording: false,
      stopping: false,
      elapsedSeconds: 0.5,
    });
    expect(f.controller.getSnapshot().clip?.size).toBe(7);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("auto-stops at five minutes and retains the final chunk", () => {
    const f = fixture();
    f.controller.start();
    vi.advanceTimersByTime(CAMERA_RECORDING_MAX_MS - 1);
    expect(f.controller.getSnapshot().recording).toBe(true);
    vi.advanceTimersByTime(1);
    expect(f.recorder().stop).toHaveBeenCalledTimes(1);
    expect(f.controller.getSnapshot()).toMatchObject({
      stopping: true,
      issue: "limit",
      elapsedSeconds: 300,
    });
    f.recorder().flushStop("final");
    expect(f.controller.getSnapshot().clip?.durationSeconds).toBe(300);
    expect(f.controller.getSnapshot().clip?.size).toBe(5);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("auto-stops at 60MiB and retains the complete final chunk up to 64MiB", async () => {
    const f = fixture();
    f.controller.start();
    const softLimit = CAMERA_RECORDING_MAX_BYTES - 4 * 1024 * 1024;
    f.recorder().data(
      new Blob([new Uint8Array(softLimit - 1)], {
        type: "video/mp4",
      })
    );
    expect(f.controller.getSnapshot().recording).toBe(true);
    expect(f.recorder().stop).not.toHaveBeenCalled();
    f.recorder().data("x");
    expect(f.recorder().stop).toHaveBeenCalledTimes(1);
    expect(f.controller.getSnapshot()).toMatchObject({
      stopping: true,
      clip: null,
      issue: "limit",
    });
    // A delayed native final chunk can consume all of the reserved 4 MiB.
    vi.advanceTimersByTime(10_000);
    f.recorder().data(
      new Blob([new Uint8Array(4 * 1024 * 1024 - 4)], {
        type: "video/mp4",
      })
    );
    f.recorder().flushStop("tail");
    expect(f.controller.getSnapshot()).toMatchObject({
      stopping: false,
      issue: "limit",
    });
    expect(f.controller.getSnapshot().clip?.size).toBe(
      CAMERA_RECORDING_MAX_BYTES
    );
    expect(f.clipBlob().size).toBe(CAMERA_RECORDING_MAX_BYTES);
    expect(await f.clipBlob().slice(-4).text()).toBe("tail");
    expect(f.recorder().stop).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);
  });

  it.each(["oversizedChunk", "finalChunk"])(
    "fails and never offers a missing-chunk clip after %s overflow",
    reason => {
      const f = fixture();
      f.controller.start();
      f.recorder().data("first");
      if (reason === "finalChunk") f.controller.stop();
      f.recorder().data(
        new Blob([new Uint8Array(CAMERA_RECORDING_MAX_BYTES)], {
          type: "video/mp4",
        })
      );
      expect(f.controller.getSnapshot()).toMatchObject({
        recording: false,
        stopping: true,
        clip: null,
        issue: "failed",
      });
      // Later small chunks must never turn a recording with a gap into a clip.
      vi.advanceTimersByTime(10_000);
      f.recorder().flushStop("tail");
      f.controller.download();
      expect(f.controller.getSnapshot()).toMatchObject({
        stopping: false,
        clip: null,
        downloaded: false,
        issue: "failed",
      });
      expect(f.createObjectURL).not.toHaveBeenCalled();
      expect(f.triggerDownload).not.toHaveBeenCalled();
      expect(f.recorder().ondataavailable).toBeNull();
      expect(f.recorder().onstop).toBeNull();
      expect(f.recorder().stop).toHaveBeenCalledTimes(1);
      expect(f.video.stop).not.toHaveBeenCalled();
      expect(vi.getTimerCount()).toBe(0);
      f.controller.start();
      expect(f.controller.getSnapshot().recording).toBe(true);
    }
  );

  it("fails when the final chunk exceeds the hard cap after a soft-limit stop", () => {
    const f = fixture();
    f.controller.start();
    f.recorder().data(
      new Blob([new Uint8Array(CAMERA_RECORDING_MAX_BYTES - 4 * 1024 * 1024)])
    );
    expect(f.controller.getSnapshot().issue).toBe("limit");
    f.recorder().data(new Blob([new Uint8Array(4 * 1024 * 1024 + 1)]));
    f.recorder().flushStop("tail");
    expect(f.controller.getSnapshot()).toMatchObject({
      stopping: false,
      clip: null,
      issue: "failed",
    });
    expect(f.createObjectURL).not.toHaveBeenCalled();
  });

  it("coalesces tiny chunks without losing their contents", async () => {
    const f = fixture();
    f.controller.start();
    for (let i = 0; i < 200; i++) f.recorder().data("x");
    f.controller.stop();
    f.recorder().flushStop("y");
    expect(await f.clipBlob().text()).toBe("x".repeat(200) + "y");
  });

  it("runtime error still retains final data without harming source tracks", async () => {
    const f = fixture();
    f.controller.start();
    f.recorder().data("before-");
    f.recorder().error();
    f.recorder().error();
    expect(f.recorder().stop).toHaveBeenCalledTimes(1);
    f.recorder().flushStop("after");
    expect(await f.clipBlob().text()).toBe("before-after");
    expect(f.controller.getSnapshot().issue).toBe("failed");
    expect(f.video.stop).not.toHaveBeenCalled();
    expect(f.audio.stop).not.toHaveBeenCalled();
  });

  it.each([false, true])(
    "waits beyond five seconds for native final data and stop (stop throws: %s)",
    async stopThrows => {
      const f = fixture();
      f.controller.start();
      f.recorder().data("partial-");
      const lateData = f.recorder().ondataavailable!;
      const lateStop = f.recorder().onstop!;
      f.recorder().stopThrows = stopThrows;
      f.controller.stop();
      vi.advanceTimersByTime(30_000);
      expect(f.controller.getSnapshot()).toMatchObject({
        recording: false,
        stopping: true,
        clip: null,
        issue: stopThrows ? "failed" : null,
      });
      expect(f.createObjectURL).not.toHaveBeenCalled();
      expect(f.recorder().ondataavailable).toBe(lateData);
      expect(f.recorder().onstop).toBe(lateStop);
      f.controller.start();
      expect(FakeMediaRecorder.instances).toHaveLength(1);
      f.recorder().flushStop("late");
      expect(await f.clipBlob().text()).toBe("partial-late");
      expect(f.controller.getSnapshot()).toMatchObject({
        stopping: false,
        issue: stopThrows ? "failed" : null,
      });
      expect(f.recorder().ondataavailable).toBeNull();
      expect(f.recorder().onstop).toBeNull();
      expect(vi.getTimerCount()).toBe(0);
      expect(f.video.stop).not.toHaveBeenCalled();
    }
  );

  it("retries a transient native stop failure without finalizing before onstop", async () => {
    const f = fixture();
    f.controller.start();
    f.recorder().data("partial-");
    f.recorder().stopThrows = true;
    f.controller.stop();
    expect(f.recorder().state).toBe("recording");
    f.recorder().stopThrows = false;
    vi.advanceTimersByTime(5_000);
    expect(f.recorder().stop).toHaveBeenCalledTimes(2);
    expect(f.recorder().state).toBe("inactive");
    expect(f.controller.getSnapshot()).toMatchObject({
      stopping: true,
      clip: null,
      issue: "failed",
    });
    vi.advanceTimersByTime(10_000);
    f.recorder().flushStop("final");
    expect(await f.clipBlob().text()).toBe("partial-final");
    expect(f.controller.getSnapshot().stopping).toBe(false);
    expect(f.video.stop).not.toHaveBeenCalled();
  });

  it("empty recordings fail without creating an empty download", () => {
    const f = fixture();
    f.controller.start();
    f.controller.stop();
    f.recorder().flushStop();
    expect(f.controller.getSnapshot()).toMatchObject({
      clip: null,
      issue: "failed",
    });
    expect(f.createObjectURL).not.toHaveBeenCalled();
  });
});

describe("pending clips, local downloads and cleanup", () => {
  it("never overwrites an undownloaded clip, even when the camera is gone", () => {
    const f = fixture();
    f.controller.start();
    f.controller.stop();
    f.recorder().flushStop("keep");
    const clip = f.controller.getSnapshot().clip;
    f.controller.setCamera(null, false);
    f.controller.start();
    expect(f.controller.getSnapshot()).toMatchObject({
      clip,
      downloaded: false,
      issue: "alreadyPending",
    });
    expect(FakeMediaRecorder.instances).toHaveLength(1);
    expect(f.revokeObjectURL).not.toHaveBeenCalled();
  });

  it("marks only a successful download trigger and revokes the old URL on next start", () => {
    const f = fixture();
    f.controller.start();
    f.controller.stop();
    f.recorder().flushStop("old");
    const clip = f.controller.getSnapshot().clip!;
    f.controller.download();
    expect(f.triggerDownload).toHaveBeenCalledWith(clip.url, clip.filename);
    expect(f.controller.getSnapshot().downloaded).toBe(true);
    expect(f.revokeObjectURL).not.toHaveBeenCalled();
    f.controller.start();
    expect(f.controller.getSnapshot()).toMatchObject({
      recording: true,
      clip: null,
      downloaded: false,
      issue: null,
    });
    expect(f.revokeObjectURL).toHaveBeenCalledTimes(1);
    expect(f.revokeObjectURL).toHaveBeenCalledWith(clip.url);
    expect(f.urls.size).toBe(0);
    f.controller.stop();
    f.recorder().flushStop("new");
    expect(f.urls.size).toBe(1);
  });

  it("retains a downloaded clip if the next recorder initialization fails", () => {
    const f = fixture();
    f.controller.start();
    f.controller.stop();
    f.recorder().flushStop("old");
    f.controller.download();
    const clip = f.controller.getSnapshot().clip;
    FakeMediaRecorder.startFails = true;
    f.controller.start();
    expect(f.controller.getSnapshot()).toMatchObject({
      clip,
      downloaded: true,
      issue: "failed",
    });
    expect(f.revokeObjectURL).not.toHaveBeenCalled();
  });

  it("download failures do not mark a clip downloaded or permit overwrite", () => {
    const f = fixture();
    f.controller.start();
    f.controller.stop();
    f.recorder().flushStop("keep");
    f.triggerDownload.mockImplementationOnce(() => {
      throw new Error("blocked");
    });
    f.controller.download();
    expect(f.controller.getSnapshot()).toMatchObject({
      downloaded: false,
      issue: "download",
    });
    f.controller.start();
    expect(FakeMediaRecorder.instances).toHaveLength(1);
    f.controller.download();
    expect(f.controller.getSnapshot()).toMatchObject({
      downloaded: true,
      issue: null,
    });
  });

  it("uses a temporary standard anchor and always removes it", () => {
    const anchor = {
      href: "",
      download: "",
      style: { display: "" },
      click: vi.fn(),
      remove: vi.fn(),
    };
    const appendChild = vi.fn();
    vi.stubGlobal("document", {
      createElement: vi.fn(() => anchor),
      body: { appendChild },
    });
    triggerCameraRecordingDownload("blob:local", "Artemis-RealHit.mp4");
    expect(anchor.href).toBe("blob:local");
    expect(anchor.download).toBe("Artemis-RealHit.mp4");
    expect(appendChild).toHaveBeenCalledWith(anchor);
    expect(anchor.click).toHaveBeenCalledTimes(1);
    expect(anchor.remove).toHaveBeenCalledTimes(1);
    anchor.click.mockImplementationOnce(() => {
      throw new Error("download failed");
    });
    expect(() =>
      triggerCameraRecordingDownload("blob:local", "clip.mp4")
    ).toThrow();
    expect(anchor.remove).toHaveBeenCalledTimes(2);
  });

  it("clear explicitly discards a pending clip and revokes its URL", () => {
    const f = fixture();
    f.controller.start();
    f.controller.stop();
    f.recorder().flushStop("old");
    const url = f.controller.getSnapshot().clip!.url;
    f.controller.clear();
    f.controller.clear();
    expect(f.revokeObjectURL).toHaveBeenCalledTimes(1);
    expect(f.revokeObjectURL).toHaveBeenCalledWith(url);
    expect(f.controller.getSnapshot()).toMatchObject({
      clip: null,
      elapsedSeconds: 0,
      downloaded: false,
      issue: null,
    });
    f.controller.start();
    expect(f.controller.getSnapshot().recording).toBe(true);
  });

  it("clear during recording detaches pending callbacks and allows a new segment", () => {
    const f = fixture();
    f.controller.start();
    const previous = f.recorder();
    const lateData = previous.ondataavailable!;
    const lateStop = previous.onstop!;
    f.controller.clear();
    expect(previous.stop).toHaveBeenCalledTimes(1);
    f.controller.start();
    lateData({ data: new Blob(["old"]) });
    lateStop();
    expect(f.controller.getSnapshot()).toMatchObject({
      recording: true,
      clip: null,
    });
    expect(f.video.stop).not.toHaveBeenCalled();
  });

  it.each([false, true])(
    "clear cancels delayed pending finalization safely (stop throws: %s)",
    stopThrows => {
      const f = fixture();
      const removeTrack = vi.spyOn(f.video, "removeEventListener");
      const removeStream = vi.spyOn(f.stream, "removeEventListener");
      f.controller.start();
      const previous = f.recorder();
      previous.data("discarded");
      const lateData = previous.ondataavailable!;
      const lateStop = previous.onstop!;
      const lateError = previous.onerror!;
      previous.stopThrows = stopThrows;
      f.controller.stop();
      vi.advanceTimersByTime(10_000);
      expect(f.controller.getSnapshot().stopping).toBe(true);
      f.controller.clear();
      f.controller.clear();
      const cleared = f.controller.getSnapshot();
      expect(cleared).toMatchObject({
        recording: false,
        stopping: false,
        elapsedSeconds: 0,
        clip: null,
        downloaded: false,
        issue: null,
      });
      expect(previous.ondataavailable).toBeNull();
      expect(previous.onstop).toBeNull();
      expect(previous.onerror).toBeNull();
      expect(removeTrack).toHaveBeenCalledWith("ended", expect.any(Function));
      expect(removeStream).toHaveBeenCalledWith(
        "inactive",
        expect.any(Function)
      );
      expect(vi.getTimerCount()).toBe(0);
      lateData({ data: new Blob(["late"]) });
      lateStop();
      lateError();
      expect(f.controller.getSnapshot()).toBe(cleared);
      expect(f.createObjectURL).not.toHaveBeenCalled();
      f.controller.start();
      const recording = f.controller.getSnapshot();
      lateData({ data: new Blob(["old"]) });
      lateStop();
      lateError();
      expect(f.controller.getSnapshot()).toBe(recording);
      expect(recording.recording).toBe(true);
      f.controller.stop();
      f.recorder().flushStop("new");
      expect(f.controller.getSnapshot().clip?.size).toBe(3);
      expect(f.video.stop).not.toHaveBeenCalled();
      expect(f.audio.stop).not.toHaveBeenCalled();
    }
  );

  it.each(["recording", "stopping", "clip"])(
    "dispose cleans %s and late callbacks cannot resurrect it",
    phase => {
      const f = fixture();
      const remove = vi.spyOn(f.video, "removeEventListener");
      const removeStream = vi.spyOn(f.stream, "removeEventListener");
      const listener = vi.fn();
      f.controller.subscribe(listener);
      f.controller.start();
      const recorder = f.recorder();
      const lateData = recorder.ondataavailable!;
      const lateStop = recorder.onstop!;
      const lateError = recorder.onerror!;
      recorder.data("partial");
      if (phase !== "recording") f.controller.stop();
      if (phase === "stopping") {
        vi.advanceTimersByTime(10_000);
        expect(f.controller.getSnapshot().stopping).toBe(true);
      }
      if (phase === "clip") recorder.flushStop("clip");
      const oldUrl = f.controller.getSnapshot().clip?.url;
      listener.mockClear();
      f.controller.dispose();
      f.controller.dispose();
      const snapshot = f.controller.getSnapshot();
      lateData({ data: new Blob(["late"]) });
      lateStop();
      lateError();
      f.video.end();
      vi.advanceTimersByTime(CAMERA_RECORDING_MAX_MS);
      f.controller.start();
      f.controller.clear();
      f.controller.download();
      expect(f.controller.getSnapshot()).toBe(snapshot);
      expect(listener).not.toHaveBeenCalled();
      expect(recorder.ondataavailable).toBeNull();
      expect(recorder.onstop).toBeNull();
      expect(recorder.onerror).toBeNull();
      expect(remove).toHaveBeenCalledWith("ended", expect.any(Function));
      expect(removeStream).toHaveBeenCalledWith(
        "inactive",
        expect.any(Function)
      );
      expect(vi.getTimerCount()).toBe(0);
      expect(f.urls.size).toBe(0);
      if (oldUrl) {
        expect(f.revokeObjectURL).toHaveBeenCalledTimes(1);
        expect(f.revokeObjectURL).toHaveBeenCalledWith(oldUrl);
      }
      expect(f.video.stop).not.toHaveBeenCalled();
      expect(f.audio.stop).not.toHaveBeenCalled();
    }
  );
});
  it("scales the bitrate with the camera resolution", () => {
    const track = (width: number, height: number) =>
      ({ getSettings: () => ({ width, height }) }) as unknown as MediaStreamTrack;
    expect(cameraRecordingBitrate(track(1920, 1080))).toBe(8_000_000);
    expect(cameraRecordingBitrate(track(1080, 1920))).toBe(8_000_000);
    expect(cameraRecordingBitrate(track(1280, 720))).toBe(CAMERA_RECORDING_BITRATE);
    expect(cameraRecordingBitrate(track(640, 480))).toBe(2_500_000);
    expect(cameraRecordingBitrate(null)).toBe(CAMERA_RECORDING_BITRATE);
  });
