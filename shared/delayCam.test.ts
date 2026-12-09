import { describe, expect, it } from "vitest";
import { delayFramePlan } from "../client/src/hooks/useDelayCam";

describe("delay cam frame plan", () => {
  it("keeps the requested frame rate and covers the delay plus headroom", () => {
    const plan = delayFramePlan(15, 4);
    expect(plan.effectiveFps).toBe(15);
    expect(plan.seconds).toBe(5);
    expect(plan.maxFrames).toBe(75);
  });

  it("caps the buffer for very long delays", () => {
    const plan = delayFramePlan(15, 60);
    expect(plan.maxFrames).toBe(240);
  });

  it("never drops below the minimum frame rate", () => {
    const plan = delayFramePlan(2, 3);
    expect(plan.effectiveFps).toBe(10);
    expect(plan.maxFrames).toBe(40);
  });
});
