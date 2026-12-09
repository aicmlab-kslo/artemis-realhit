import { describe, expect, it } from "vitest";
import {
  ANGLE_DEFS,
  ANGLE_IDS,
  angleDef,
  angleLabel,
  angleShort,
  anglesConfidence,
  computeAngle,
  computeAngles,
  parseAngleId,
  type AngleId,
} from "./angles";
import type { PoseLandmark } from "./pose";

type SkeletonPoints = Record<number, { x: number; y: number; visibility?: number }>;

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

describe("角度目錄", () => {
  it("代號冇重複，而且每個都有三個點", () => {
    const ids = ANGLE_DEFS.map(def => def.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const def of ANGLE_DEFS) {
      expect(def.points).toHaveLength(3);
      expect(new Set(def.points).size).toBe(3);
    }
  });

  it("左肩關節＝landmarks 12 → 11 → 13（同規格一致）", () => {
    expect(angleDef("left_shoulder_line")?.points).toEqual([12, 11, 13]);
  });

  it("所有角度都係左右各一個（除咗左右唔對稱嘅組合）", () => {
    const left = ANGLE_IDS.filter(id => id.startsWith("left_"));
    const right = ANGLE_IDS.filter(id => id.startsWith("right_"));
    expect(left.length).toBe(right.length);
  });

  it("舊代號／亂打嘅字串會當冇", () => {
    expect(parseAngleId("shoulder")).toBeNull();
    expect(parseAngleId("left_shoulder_line")).toBe("left_shoulder_line");
    expect(parseAngleId(null)).toBeNull();
  });

  it("有名稱可以用", () => {
    expect(angleLabel("right_elbow")).toContain("右肘");
    expect(angleShort("right_elbow")).toBe("右肘");
  });
});

describe("computeAngle", () => {
  const def = ANGLE_DEFS.find(item => item.id === "left_shoulder_line")!;

  it("12 → 11 → 13 嘅直角 = 90°", () => {
    const landmarks = skeleton({
      12: { x: 0, y: 1 }, // 右肩喺下面 → 肩線垂直
      11: { x: 0, y: 0 }, // 左肩（頂點）
      13: { x: 1, y: 0 }, // 左肘水平
    });
    expect(computeAngle(landmarks, def)).toBeCloseTo(90, 6);
  });

  it("手臂同肩線成一直線 = 180°", () => {
    const landmarks = skeleton({
      12: { x: 0, y: 0 },
      11: { x: 0, y: 1 },
      13: { x: 0, y: 2 },
    });
    expect(computeAngle(landmarks, def)).toBeCloseTo(180, 6);
  });

  it("永遠唔會超過 180°（ACUTE ANGLE）", () => {
    const landmarks = skeleton({
      12: { x: -5, y: 0 },
      11: { x: 0, y: 0 },
      13: { x: -1, y: 0.2 },
    });
    const value = computeAngle(landmarks, def)!;
    expect(value).toBeGreaterThan(0);
    expect(value).toBeLessThanOrEqual(180);
  });

  it("有一點睇唔清就回 null（唔會亂填）", () => {
    const landmarks = skeleton({
      12: { x: 0, y: 1, visibility: 0.1 },
      11: { x: 0, y: 0 },
      13: { x: 1, y: 0 },
    });
    expect(computeAngle(landmarks, def)).toBeNull();
  });

  it("冇咗一點（例如走出鏡頭）就回 null", () => {
    const landmarks = skeleton({
      11: { x: 0, y: 0 },
      13: { x: 1, y: 0 },
    });
    expect(computeAngle(landmarks, def)).toBeNull();
  });
});

describe("computeAngles / anglesConfidence", () => {
  it("只回傳量到嘅角度", () => {
    const landmarks = skeleton({
      11: { x: 0, y: 0 },
      13: { x: 1, y: 0 },
      15: { x: 1, y: 1 },
      19: { x: 1, y: 2 },
    });
    const values = computeAngles(landmarks, ["left_elbow", "left_wrist", "left_knee"]);
    expect(values.left_elbow).toBeCloseTo(90, 3);
    expect(values.left_wrist).toBeCloseTo(180, 3);
    expect(values.left_knee).toBeUndefined();
  });

  it("信心＝所選角度用到嘅點嘅平均可見度", () => {
    const landmarks = skeleton({
      11: { x: 0, y: 0, visibility: 0.9 },
      13: { x: 1, y: 0, visibility: 0.6 },
      15: { x: 1, y: 1, visibility: 0.9 },
    });
    expect(anglesConfidence(landmarks, ["left_elbow"])).toBeCloseTo(0.8, 6);
    expect(anglesConfidence(landmarks, [])).toBe(0);
  });

  it("每個目錄項目都計得出（用一副正常骨架）", () => {
    const landmarks = skeleton({
      0: { x: 0, y: -1 },
      7: { x: -0.1, y: -1 },
      8: { x: 0.1, y: -1 },
      9: { x: -0.05, y: -0.9 },
      10: { x: 0.05, y: -0.9 },
      11: { x: -0.2, y: 0 },
      12: { x: 0.2, y: 0 },
      13: { x: -0.4, y: 0.3 },
      14: { x: 0.4, y: 0.3 },
      15: { x: -0.6, y: 0.3 },
      16: { x: 0.6, y: 0.3 },
      19: { x: -0.7, y: 0.3 },
      20: { x: 0.7, y: 0.3 },
      23: { x: -0.15, y: 0.6 },
      24: { x: 0.15, y: 0.6 },
      25: { x: -0.15, y: 1.2 },
      26: { x: 0.15, y: 1.2 },
      27: { x: -0.15, y: 1.8 },
      28: { x: 0.15, y: 1.8 },
      31: { x: -0.15, y: 2.0 },
      32: { x: 0.15, y: 2.0 },
    });
    const values = computeAngles(landmarks, ANGLE_IDS as AngleId[]);
    for (const def of ANGLE_DEFS) {
      expect(values[def.id]).toBeTypeOf("number");
      expect(values[def.id]!).toBeGreaterThanOrEqual(0);
      expect(values[def.id]!).toBeLessThanOrEqual(180);
    }
  });
});
