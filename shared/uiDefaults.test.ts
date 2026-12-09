import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Disclosure } from "../client/src/components/archery/Disclosure";
import { LiveCoachPanel } from "../client/src/components/archery/LiveCoachPanel";
import { setLang } from "./i18n";

const state = vi.hoisted(() => ({
  cameraStatus: "running" as "running" | "idle" | "error",
  recording: false,
  stopping: false,
  elapsedSeconds: 12,
  downloaded: false,
  clip: null as { url: string; filename: string; size: number; durationSeconds: number } | null,
}));

vi.mock("@/hooks/usePoseDetection", () => ({
  usePoseDetection: () => ({
    status: state.cameraStatus,
    error: state.cameraStatus === "error" ? "Camera permission denied" : null,
    frame: null,
    stream: null,
    start: vi.fn(),
    stop: vi.fn(),
  }),
}));
vi.mock("@/hooks/useDelayCam", () => ({
  useDelayCam: () => ({ ready: true, fps: 18, canvasRef: { current: null } }),
}));
vi.mock("@/hooks/useCameraRecorder", () => ({
  useCameraRecorder: () => ({
    supported: true,
    recording: state.recording,
    stopping: state.stopping,
    elapsedSeconds: state.elapsedSeconds,
    downloaded: state.downloaded,
    clip: state.clip,
    issue: null,
    start: vi.fn(),
    stop: vi.fn(),
    download: vi.fn(),
    clear: vi.fn(),
  }),
}));

const props = {
  auto: {
    enabled: true,
    ready: true,
    sensitivity: "normal" as const,
    onEnabledChange: vi.fn(),
    onSensitivityChange: vi.fn(),
    onQuickMap: vi.fn(),
    onShot: vi.fn(),
  },
  side: "auto" as const,
  onSideChange: vi.fn(),
  joints: [],
  date: "2026-12-09",
  totals: { date: "2026-12-09", total: 0, success: 0, fail: 0, successRate: 0 },
  shots: [],
};

function cameraMarkup() {
  return renderToStaticMarkup(createElement(LiveCoachPanel, props));
}

beforeEach(() => {
  setLang("zh");
  state.cameraStatus = "running";
  state.recording = false;
  state.stopping = false;
  state.downloaded = false;
  state.clip = null;
  vi.stubGlobal("window", { matchMedia: () => ({ matches: true }) });
  vi.stubGlobal("localStorage", { getItem: () => "0", setItem: vi.fn() });
});

afterEach(() => {
  setLang("zh");
  vi.unstubAllGlobals();
});

describe("clean camera defaults", () => {
  it.each([320, 390, 820, 1180, 1440])("foldouts start closed at viewport %i", width => {
    vi.stubGlobal("window", { innerWidth: width, matchMedia: () => ({ matches: width >= 1024 }) });
    const markup = renderToStaticMarkup(createElement(Disclosure, {
      title: "Controls",
      children: createElement("span", null, "expanded-only-content"),
    }));
    expect(markup).toContain('aria-expanded="false"');
    expect(markup).not.toContain("expanded-only-content");
  });

  it("preserves an explicitly requested open foldout", () => {
    const markup = renderToStaticMarkup(createElement(Disclosure, {
      title: "Controls",
      defaultOpen: true,
      children: "expanded-only-content",
    }));
    expect(markup).toContain('aria-expanded="true"');
    expect(markup).toContain("expanded-only-content");
  });

  it("shows live video first even when the delay buffer is ready", () => {
    const markup = cameraMarkup();
    const video = markup.match(/<video\b[^>]*class="([^"]*)"/);
    expect(video).not.toBeNull();
    expect(video?.[1]).not.toContain("opacity-0");
    expect(markup).toContain('aria-label="切換至延遲回顧"');
    expect(markup).toContain('aria-label="開始錄影"');
    expect(markup).not.toContain("錄影中");
    expect(markup).not.toContain('aria-expanded="true"');
    expect(markup).not.toContain("自動數箭：開");
  });

  it("shows a recording indicator only during real recording", () => {
    state.recording = true;
    const markup = cameraMarkup();
    expect(markup).toContain("錄影中 0:12");
    expect(markup).toContain('aria-label="停止錄影"');
  });

  it("turns the recording control into download for an unsaved clip", () => {
    state.clip = { url: "blob:test", filename: "Artemis-RealHit-test.mp4", size: 1024, durationSeconds: 12 };
    const markup = cameraMarkup();
    expect(markup).toContain('aria-label="下載影片"');
    expect(markup).not.toContain("錄影中");
  });

  it("keeps the retry action available on camera errors", () => {
    state.cameraStatus = "error";
    const markup = cameraMarkup();
    expect(markup).toContain("Camera permission denied");
    expect(markup).toContain("開啟鏡頭");
  });

  it("keeps the live and recording controls translated in English", () => {
    setLang("en");
    const markup = cameraMarkup();
    expect(markup).toContain('aria-label="Start recording"');
    expect(markup).toContain("Live");
    expect(markup).not.toContain("開始錄影");
  });
});
