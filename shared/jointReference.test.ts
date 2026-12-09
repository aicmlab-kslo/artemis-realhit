import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { JointAngleReference, JointReferencePicture } from "../client/src/components/archery/JointAngleReference";
import { Disclosure } from "../client/src/components/archery/Disclosure";
import SettingsPage from "../client/src/pages/Settings";
import { ANGLE_DEFS } from "./angles";
import { setLang } from "./i18n";
import {
  JOINT_REFERENCE_LOCATIONS,
  JOINT_REFERENCE_POINTS,
  jointReferenceGeometry,
} from "./jointReference";

vi.mock("@/components/archery/AuthGate", () => ({
  AuthGate: ({ children }: { children: ReactNode }) => children,
}));
vi.mock("@/components/archery/AppShell", () => ({
  AppShell: ({ children }: { children: ReactNode }) => children,
}));
vi.mock("@/components/archery/ProfileManager", () => ({
  ProfileManager: () => createElement(Disclosure, { title: "Local users", children: "user controls" }),
}));
vi.mock("@/lib/localClient", () => ({
  trpc: {
    useUtils: () => ({}),
    joints: {
      list: { useQuery: () => ({ data: [], isLoading: false, error: null }) },
      save: { useMutation: () => ({ mutate: vi.fn(), isPending: false }) },
    },
  },
}));

const props = {
  angleId: "left_shoulder_line" as const,
  open: true,
  onOpenChange: vi.fn(),
  onAngleChange: vi.fn(),
};

afterEach(() => setLang("zh"));

describe("joint location reference", () => {
  it("maps exactly 16 angle choices to 12 anatomical vertices", () => {
    expect(ANGLE_DEFS).toHaveLength(16);
    expect(JOINT_REFERENCE_LOCATIONS).toHaveLength(12);
    const choices = JOINT_REFERENCE_LOCATIONS.flatMap(location => location.choices);
    expect(choices).toHaveLength(16);
    expect(new Set(choices.map(choice => choice.id)).size).toBe(16);
    expect(choices.map(choice => choice.number).sort((a, b) => a - b)).toEqual(ANGLE_DEFS.map((_, i) => i + 1));
  });

  it.each(ANGLE_DEFS)("highlights the exact triplet and vertex for $id", def => {
    const geometry = jointReferenceGeometry(def.id);
    expect(geometry.a).toEqual(JOINT_REFERENCE_POINTS[def.points[0]]);
    expect(geometry.vertex).toEqual(JOINT_REFERENCE_POINTS[def.points[1]]);
    expect(geometry.c).toEqual(JOINT_REFERENCE_POINTS[def.points[2]]);
    expect(geometry.arcPath).not.toMatch(/NaN|Infinity/);
    const markup = renderToStaticMarkup(createElement(JointReferencePicture, { angleId: def.id }));
    expect(markup).toContain(`data-angle-highlight="${def.id}"`);
    expect(markup).toContain(`data-reference-points="${def.points.join(",")}"`);
    expect(markup).toContain('viewBox="0 0 360 480"');
    expect(markup).toContain('role="img"');
    expect(markup.match(/data-joint-location=/g)).toHaveLength(12);
  });

  it("distinguishes shared shoulder and hip vertices without losing either reference", () => {
    const shoulderLine = jointReferenceGeometry("left_shoulder_line");
    const shoulderTrunk = jointReferenceGeometry("left_shoulder_trunk");
    expect(shoulderLine.vertex).toEqual(shoulderTrunk.vertex);
    expect(shoulderLine.a.label).toBe("右肩");
    expect(shoulderTrunk.a.label).toBe("左髖");
    expect(shoulderLine.arcPath).not.toBe(shoulderTrunk.arcPath);
    const hipLine = jointReferenceGeometry("right_hip_line");
    const hipTrunk = jointReferenceGeometry("right_hip_trunk");
    expect(hipLine.vertex).toEqual(hipTrunk.vertex);
    expect(hipLine.a.label).toBe("左髖");
    expect(hipTrunk.a.label).toBe("右肩");
    expect(hipLine.arcPath).not.toBe(hipTrunk.arcPath);
  });

  it("places body left on the viewer's right in front view", () => {
    for (const [left, right] of [[11, 12], [13, 14], [15, 16], [19, 20], [23, 24], [25, 26], [27, 28], [31, 32]]) {
      expect(JOINT_REFERENCE_POINTS[left].x).toBeGreaterThan(JOINT_REFERENCE_POINTS[right].x);
    }
  });

  it("allows the guide to be collapsed", () => {
    const markup = renderToStaticMarkup(createElement(JointAngleReference, { ...props, open: false }));
    expect(markup).toContain('aria-expanded="false"');
    expect(markup).not.toContain('role="img"');
    expect(markup).not.toContain("data-angle-choice=");
  });

  it("shows the picture on opening Settings while other foldouts stay closed", () => {
    const markup = renderToStaticMarkup(createElement(SettingsPage));
    expect(markup).toContain('role="img"');
    expect(markup.match(/data-angle-choice=/g)).toHaveLength(16);
    expect(markup.match(/aria-expanded="true"/g)).toHaveLength(1);
    expect(markup.match(/aria-expanded="false"/g)).toHaveLength(2);
    expect(markup.indexOf('data-angle-highlight=')).toBeLessThan(markup.indexOf("關節角度與可接受範圍"));
    expect(markup).not.toContain("user controls");
  });

  it("shows the default-open Settings guide in English", () => {
    setLang("en");
    const markup = renderToStaticMarkup(createElement(SettingsPage));
    expect(markup).toContain("Joint location guide (16 angles)");
    expect(markup).toContain('role="img"');
    expect(markup.match(/aria-expanded="true"/g)).toHaveLength(1);
  });

  it("provides 16 keyboard and touch buttons and one selected preview", () => {
    const markup = renderToStaticMarkup(createElement(JointAngleReference, { ...props, angleId: "right_hip_trunk" }));
    expect(markup.match(/data-angle-choice=/g)).toHaveLength(16);
    expect(markup.match(/aria-pressed="true"/g)).toHaveLength(1);
    expect(markup).toContain('data-angle-highlight="right_hip_trunk"');
    expect(markup).toContain('min-h-11');
    expect(markup).toContain('aria-live="polite"');
    expect(markup).toContain("示意圖不代表建議姿勢或角度範圍。");
  });

  it("translates every visible guide label in English", () => {
    setLang("en");
    const markup = renderToStaticMarkup(createElement(JointAngleReference, { ...props, angleId: "left_wrist" }));
    expect(markup).toContain("Joint location guide (16 angles)");
    expect(markup).toContain("Body left");
    expect(markup).toContain("Body right");
    expect(markup).toContain("Left index finger");
    expect(markup).toContain("shoulder line");
    expect(markup).toContain("trunk");
    expect(markup).toContain("pelvis line");
    expect(markup).not.toMatch(/[\u3400-\u9fff]/);
  });
});
