import { describe, expect, it } from "vitest";
import { cameraRotation, rotatedBox } from "../client/src/lib/cameraOrientation";

describe("camera orientation", () => {
  it("leaves matching orientations alone", () => {
    expect(cameraRotation(1080, 1920, 390, 844)).toBe(0);
    expect(cameraRotation(1920, 1080, 1280, 720)).toBe(0);
  });

  it("turns a landscape stream upright in a portrait window", () => {
    expect(cameraRotation(1920, 1080, 390, 844)).toBe(90);
  });

  it("turns a portrait stream upright in a landscape window", () => {
    expect(cameraRotation(1080, 1920, 844, 390)).toBe(270);
  });

  it("ignores missing dimensions", () => {
    expect(cameraRotation(0, 0, 390, 844)).toBe(0);
  });

  it("swaps the box for quarter turns only", () => {
    expect(rotatedBox(390, 844, 90)).toEqual({ width: 844, height: 390 });
    expect(rotatedBox(390, 844, 270)).toEqual({ width: 844, height: 390 });
    expect(rotatedBox(390, 844, 180)).toEqual({ width: 390, height: 844 });
    expect(rotatedBox(390, 844, 0)).toEqual({ width: 390, height: 844 });
  });
});
