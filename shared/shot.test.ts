import { describe, expect, it } from "vitest";
import { isAngleInRange, isShotSuccessful, pickOutOfRange } from "./shot";

describe("isAngleInRange", () => {
  it("上下限本身都算喺 range 內", () => {
    expect(isAngleInRange(60, 60, 110)).toBe(true);
    expect(isAngleInRange(110, 60, 110)).toBe(true);
    expect(isAngleInRange(85, 60, 110)).toBe(true);
  });

  it("超出上下限就唔算", () => {
    expect(isAngleInRange(59.9, 60, 110)).toBe(false);
    expect(isAngleInRange(110.1, 60, 110)).toBe(false);
    expect(isAngleInRange(-10, 0, 180)).toBe(false);
  });
});

describe("isShotSuccessful", () => {
  const shoulder = { minAngle: 60, maxAngle: 110 };
  const elbow = { minAngle: 80, maxAngle: 140 };
  const wrist = { minAngle: 150, maxAngle: 180 };

  it("所有關節都喺 range 內 = 有效練習", () => {
    expect(
      isShotSuccessful([
        { angle: 90, ...shoulder },
        { angle: 100, ...elbow },
        { angle: 165, ...wrist },
      ]),
    ).toBe(true);
  });

  it("任何一個關節 out of range 就當 fail", () => {
    expect(
      isShotSuccessful([
        { angle: 90, ...shoulder },
        { angle: 100, ...elbow },
        { angle: 120, ...wrist },
      ]),
    ).toBe(false);
  });

  it("邊界值算成功", () => {
    expect(
      isShotSuccessful([
        { angle: 60, ...shoulder },
        { angle: 140, ...elbow },
        { angle: 180, ...wrist },
      ]),
    ).toBe(true);
  });

  it("一個關節都冇 = 唔算成功", () => {
    expect(isShotSuccessful([])).toBe(false);
  });
});

describe("pickOutOfRange", () => {
  it("只回傳出界嘅關節", () => {
    const picked = pickOutOfRange([
      { jointName: "肩關節", angle: 90, minAngle: 60, maxAngle: 110 },
      { jointName: "肘關節", angle: 150, minAngle: 80, maxAngle: 140 },
    ]);

    expect(picked.map(item => item.jointName)).toEqual(["肘關節"]);
  });
});
