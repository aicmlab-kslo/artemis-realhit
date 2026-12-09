import { describe, expect, it } from "vitest";
import {
  angleAt,
  isPoseUsable,
  pickSide,
  sideConfidence,
  smoothAngle,
  type PoseLandmark,
} from "./pose";

type SkeletonPoints = Record<number, { x: number; y: number; visibility?: number }>;

/** 砌一副 33 點嘅骨架，只填我哋關心嘅索引。 */
function skeleton(points: SkeletonPoints): PoseLandmark[] {
  const landmarks: PoseLandmark[] = Array.from({ length: 33 }, () => ({
    x: 0,
    y: 0,
    visibility: 0,
  }));
  for (const [index, point] of Object.entries(points)) {
    landmarks[Number(index)] = { visibility: 0.9, ...point };
  }
  return landmarks;
}

describe("angleAt", () => {
  it("直角 = 90°", () => {
    expect(angleAt({ x: 0, y: 1 }, { x: 0, y: 0 }, { x: 1, y: 0 })).toBeCloseTo(90, 6);
  });

  it("成一直線 = 180°", () => {
    expect(angleAt({ x: 0, y: -1 }, { x: 0, y: 0 }, { x: 0, y: 1 })).toBeCloseTo(180, 6);
  });

  it("同一方向 = 0°", () => {
    expect(angleAt({ x: 0, y: 1 }, { x: 0, y: 0 }, { x: 0, y: 2 })).toBeCloseTo(0, 6);
  });

  it("點重叠到計唔到就回 null", () => {
    expect(angleAt({ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 1, y: 0 })).toBeNull();
  });

  it("比例唔影響結果（只看方向）", () => {
    expect(angleAt({ x: 0, y: 10 }, { x: 0, y: 0 }, { x: 3, y: 3 })).toBeCloseTo(45, 6);
  });
});
describe("信心同揀邊", () => {
  it("睇得清嘅一邊信心高", () => {
    const landmarks = skeleton({
      12: { x: 0, y: 0, visibility: 0.99 },
      14: { x: 1, y: 0, visibility: 0.98 },
      16: { x: 1, y: 1, visibility: 0.97 },
      11: { x: 0, y: 0, visibility: 0.2 },
      13: { x: -1, y: 0, visibility: 0.2 },
      15: { x: -2, y: 0, visibility: 0.2 },
    });

    expect(sideConfidence(landmarks, "right")).toBeGreaterThan(0.9);
    expect(pickSide(landmarks)).toBe("right");
    expect(isPoseUsable(landmarks, "right")).toBe(true);
    expect(isPoseUsable(landmarks, "left")).toBe(false);
  });

  it("缺點嘅一邊信心 = 0，會揀另一邊", () => {
    const landmarks = skeleton({
      11: { x: 0, y: 0, visibility: 0.9 },
      13: { x: -1, y: 0, visibility: 0.9 },
      15: { x: -2, y: 0, visibility: 0.9 },
    });
    expect(sideConfidence(landmarks, "right")).toBe(0);
    expect(pickSide(landmarks)).toBe("left");
  });
});

describe("smoothAngle", () => {
  it("第一次直接採用", () => {
    expect(smoothAngle(null, 90)).toBe(90);
  });

  it("之後向新值靠攏，唔會即刻跳", () => {
    expect(smoothAngle(90, 100, 0.5)).toBe(95);
  });

  it("新值係 null 就保持舊值（短暫遮擋唔會跳去 null）", () => {
    expect(smoothAngle(90, null)).toBe(90);
  });
});
