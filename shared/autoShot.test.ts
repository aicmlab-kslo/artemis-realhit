import { describe, expect, it } from "vitest";
import {
  AutoShotDetector,
  SENSITIVITY_PRESETS,
  type AutoShotFrame,
  type AutoShotResult,
} from "./autoShot";
import type { MeasuredAngles } from "./angles";
import type { PoseLandmark } from "./pose";

const point = (x: number, y: number, visibility = 0.95): PoseLandmark => ({
  x,
  y,
  visibility,
});

/**
 * 砌一個側面嘅射手骨架（左邊係持弓手，右邊係拉弦手）：
 *   鼻 (0.5, 0.3)｜左肩 (0.42, 0.5)｜右肩 (0.72, 0.5) → 肩寬 = 0.30
 *   持弓手（左）：伸直（肘 0.22、腕 0.02）／屈曲（摸面）／影唔到
 *   拉弦手（右）：手腕同手肘由參數決定
 */
function archerPose(options: {
  hand: { x: number; y: number };
  elbow?: { x: number; y: number };
  bowArm?: "extended" | "folded" | "hidden";
}): PoseLandmark[] {
  const points: PoseLandmark[] = Array.from({ length: 33 }, () => point(0.5, 0.95, 0.1));
  points[0] = point(0.5, 0.3); // 鼻
  points[11] = point(0.42, 0.5); // 左肩（持弓手）
  points[12] = point(0.72, 0.5); // 右肩（拉弦手）

  const bowArm = options.bowArm ?? "extended";
  if (bowArm === "folded") {
    points[13] = point(0.34, 0.56);
    points[15] = point(0.46, 0.44);
  } else if (bowArm === "hidden") {
    points[13] = point(0.34, 0.56, 0.1);
    points[15] = point(0.46, 0.44, 0.1);
  } else {
    points[13] = point(0.22, 0.5); // 左肘伸直
    points[15] = point(0.02, 0.5);
  }

  const elbow = options.elbow ?? { x: 0.86, y: 0.44 };
  points[14] = point(elbow.x, elbow.y);
  points[16] = point(options.hand.x, options.hand.y);
  return points;
}

/**
 * 滿弓 ANCHOR：手腕停喺下巴（距離鼻約 0.67 肩寬、喺頸線以上、未過頸線）。
 * 數值參照真實射手相片量到嘅讀數（下巴距離 0.65、向前 -0.32）。
 */
const ANCHOR_POSE = archerPose({ hand: { x: 0.65, y: 0.43 } });
/** 放箭完成：拉弦手向後掠過頸線（下巴距離 1.05 肩寬、向前 -0.83）。 */
const RELEASED_POSE = archerPose({ hand: { x: 0.8, y: 0.4 }, elbow: { x: 0.9, y: 0.42 } });

const ANGLES: MeasuredAngles = { right_shoulder_line: 100, right_elbow: 45, right_wrist: 175 };
const UNKNOWN: MeasuredAngles = {};

function frame(
  t: number,
  landmarks: PoseLandmark[],
  angles: MeasuredAngles = ANGLES,
): AutoShotFrame {
  return { t, landmarks, angles, usable: Object.keys(angles).length > 0 };
}

/** 由 startAt 開始企定定開弓，然後放箭。 */
function drawAndRelease(
  detector: AutoShotDetector,
  startAt: number,
  holdMs = 900,
): { events: AutoShotResult["events"]; last: AutoShotResult; t: number } {
  const events: AutoShotResult["events"] = [];
  let t = startAt;
  const step = 50;
  let last: AutoShotResult | null = null;
  for (let held = 0; held <= holdMs; held += step) {
    last = detector.push(frame(t, ANCHOR_POSE));
    events.push(...last.events);
    t += step;
  }
  last = detector.push(frame(t, RELEASED_POSE));
  events.push(...last.events);
  return { events, last, t: t + step };
}

describe("AutoShotDetector", () => {
  it("開弓定住再放箭 = 計一支，角度係滿弓時嗰組", () => {
    const detector = new AutoShotDetector(SENSITIVITY_PRESETS.normal);
    const { events } = drawAndRelease(detector, 0);
    expect(events).toHaveLength(1);
    expect(events[0].angles).toEqual(ANGLES);
  });

  it("滿弓時報「下巴」，放箭後報「頸後」", () => {
    const detector = new AutoShotDetector(SENSITIVITY_PRESETS.normal);
    let t = 0;
    let anchoring: AutoShotResult | null = null;
    for (let held = 0; held <= 900; held += 50) {
      anchoring = detector.push(frame(t, ANCHOR_POSE));
      t += 50;
    }
    expect(anchoring?.drawHand?.zone).toBe("chin");

    const released = detector.push(frame(t, RELEASED_POSE));
    expect(released.drawHand?.zone).toBe("behind");
    expect(released.drawHand?.side).toBe("right");
  });

  it("連續幾支：冷卻過後再開弓會再計", () => {
    const detector = new AutoShotDetector(SENSITIVITY_PRESETS.normal);
    const first = drawAndRelease(detector, 0);
    expect(first.events).toHaveLength(1);

    // 冷卻期間就算再放箭都唔會計
    const tooEarly = drawAndRelease(detector, first.t + 100);
    expect(tooEarly.events).toHaveLength(0);

    // 冷卻過後就正常
    const second = drawAndRelease(detector, first.t + SENSITIVITY_PRESETS.normal.cooldownMs + 200);
    expect(second.events).toHaveLength(1);
  });

  it("手只喺下巴附近慢慢郁（冇過頸線）唔會當放箭", () => {
    const detector = new AutoShotDetector(SENSITIVITY_PRESETS.normal);
    let t = 0;
    for (let held = 0; held <= 900; held += 50) {
      expect(detector.push(frame(t, ANCHOR_POSE)).events).toHaveLength(0);
      t += 50;
    }
    // 手腕每格向下、向前慢慢郁 0.01：仍然貼住下巴 → 唔應該計
    for (let i = 1; i <= 20; i += 1) {
      const pose = archerPose({ hand: { x: 0.65 + i * 0.002, y: 0.43 + i * 0.006 } });
      expect(detector.push(frame(t, pose)).events).toHaveLength(0);
      t += 50;
    }
  });

  it("手向前（持弓方向）走開，唔係頸後，唔會當放箭", () => {
    const detector = new AutoShotDetector(SENSITIVITY_PRESETS.normal);
    let t = 0;
    for (let held = 0; held <= 900; held += 50) {
      detector.push(frame(t, ANCHOR_POSE));
      t += 50;
    }
    // 向前（x 細）走：向前值上升，唔係掠過頸線
    const forwardPose = archerPose({ hand: { x: 0.46, y: 0.36 }, elbow: { x: 0.62, y: 0.4 } });
    expect(detector.push(frame(t, forwardPose)).events).toHaveLength(0);
  });

  it("持弓手縮埋（摸面／托頭）唔會當開弓", () => {
    const detector = new AutoShotDetector(SENSITIVITY_PRESETS.normal);
    const petted = archerPose({ hand: { x: 0.65, y: 0.43 }, bowArm: "folded" });
    let t = 0;
    for (let i = 0; i < 30; i += 1) {
      expect(detector.push(frame(t, petted)).events).toHaveLength(0);
      t += 50;
    }
    const away = archerPose({ hand: { x: 0.9, y: 0.3 }, bowArm: "folded" });
    expect(detector.push(frame(t, away)).events).toHaveLength(0);
  });

  it("持弓手影唔到（出咗鏡頭）都要照計", () => {
    const detector = new AutoShotDetector(SENSITIVITY_PRESETS.normal);
    const anchor = archerPose({ hand: { x: 0.65, y: 0.43 }, bowArm: "hidden" });
    const release = archerPose({
      hand: { x: 0.8, y: 0.4 },
      elbow: { x: 0.9, y: 0.42 },
      bowArm: "hidden",
    });
    let t = 0;
    for (let held = 0; held <= 900; held += 50) {
      expect(detector.push(frame(t, anchor)).events).toHaveLength(0);
      t += 50;
    }
    expect(detector.push(frame(t, release)).events).toHaveLength(1);
  });

  it("拉弦手肘量唔準（肘同肩重叠）都要照計", () => {
    const detector = new AutoShotDetector(SENSITIVITY_PRESETS.normal);
    const anchor = archerPose({ hand: { x: 0.65, y: 0.43 }, elbow: { x: 0.72, y: 0.5 } });
    const release = archerPose({ hand: { x: 0.8, y: 0.4 }, elbow: { x: 0.72, y: 0.5 } });
    let t = 0;
    for (let held = 0; held <= 900; held += 50) {
      expect(detector.push(frame(t, anchor)).events).toHaveLength(0);
      t += 50;
    }
    expect(detector.push(frame(t, release)).events).toHaveLength(1);
  });

  it("單格雜訊唔會中斷滿弓（連續幾格睇唔到先當離開）", () => {
    const detector = new AutoShotDetector(SENSITIVITY_PRESETS.normal);
    let t = 0;
    for (let held = 0; held <= 900; held += 50) {
      detector.push(frame(t, ANCHOR_POSE));
      t += 50;
    }
    // 兩格手腕睇唔清（雜訊）：唔應該中斷
    const noisy = ANCHOR_POSE.map((landmark, index) =>
      index === 16 ? point(landmark.x, landmark.y, 0.1) : landmark,
    );
    detector.push(frame(t, noisy));
    t += 50;
    detector.push(frame(t, noisy));
    t += 50;
    expect(detector.push(frame(t, RELEASED_POSE)).events).toHaveLength(1);
  });

  it("冇開弓就高速揮手唔會計", () => {
    const detector = new AutoShotDetector(SENSITIVITY_PRESETS.normal);
    const idle = archerPose({ hand: { x: 0.5, y: 0.9 } });
    expect(detector.push(frame(0, idle)).events).toHaveLength(0);
    const waving = archerPose({ hand: { x: 0.1, y: 0.4 } });
    expect(detector.push(frame(50, waving)).events).toHaveLength(0);
  });

  it("滿弓但角度睇唔清：唔會亂計，會標明 unclear", () => {
    const detector = new AutoShotDetector(SENSITIVITY_PRESETS.normal);
    let t = 0;
    for (let held = 0; held <= 900; held += 50) {
      expect(detector.push(frame(t, ANCHOR_POSE, UNKNOWN)).events).toHaveLength(0);
      t += 50;
    }
    const released = detector.push(frame(t, RELEASED_POSE, UNKNOWN));
    expect(released.events).toHaveLength(0);
    expect(released.skipped).toBe("unclear");
  });

  it("中途先睇清角度：用最後量到嗰組", () => {
    const detector = new AutoShotDetector(SENSITIVITY_PRESETS.normal);
    let t = 0;
    for (let held = 0; held < 400; held += 50) {
      detector.push(frame(t, ANCHOR_POSE, UNKNOWN));
      t += 50;
    }
    const later: MeasuredAngles = { right_shoulder_line: 120, right_elbow: 40, right_wrist: 178 };
    for (let held = 400; held <= 900; held += 50) {
      detector.push(frame(t, ANCHOR_POSE, later));
      t += 50;
    }
    const released = detector.push(frame(t, RELEASED_POSE, later));
    expect(released.events).toHaveLength(1);
    expect(released.events[0].angles).toEqual(later);
  });

  it("滿弓企很久先放箭：唔會亂計，最後只計一支", () => {
    const detector = new AutoShotDetector(SENSITIVITY_PRESETS.normal);
    let t = 0;
    for (let held = 0; held <= 11000; held += 100) {
      expect(detector.push(frame(t, ANCHOR_POSE)).events).toHaveLength(0);
      t += 100;
    }
    const released = detector.push(frame(t, RELEASED_POSE));
    expect(released.events).toHaveLength(1);
  });

  it("鏡頭冇人：唔會計，亦唔會殘留狀態", () => {
    const detector = new AutoShotDetector(SENSITIVITY_PRESETS.normal);
    const empty: PoseLandmark[] = [];
    for (let t = 0; t <= 2000; t += 100) {
      const result = detector.push(frame(t, empty, UNKNOWN));
      expect(result.events).toHaveLength(0);
      expect(result.noPose).toBe(true);
    }
    expect(detector.getPhase()).toBe("idle");
  });

  it("reset() 之後唔會帶住上一次嘅狀態", () => {
    const detector = new AutoShotDetector(SENSITIVITY_PRESETS.normal);
    const first = drawAndRelease(detector, 0);
    expect(first.events).toHaveLength(1);
    detector.reset();
    const second = drawAndRelease(detector, first.t + 50);
    expect(second.events).toHaveLength(1);
  });

  it("高靈敏度可以捉到短時間滿弓", () => {
    const fast = new AutoShotDetector(SENSITIVITY_PRESETS.high);
    const { events } = drawAndRelease(fast, 0, 500);
    expect(events).toHaveLength(1);

    const normal = new AutoShotDetector(SENSITIVITY_PRESETS.normal);
    expect(drawAndRelease(normal, 0, 500).events).toHaveLength(0);
  });

  it("標準 0.8 秒規則：滿弓未夠 0.8 秒唔當一支箭，夠 0.8 秒先計", () => {
    expect(SENSITIVITY_PRESETS.normal.minAnchorMs).toBe(800);

    const short = new AutoShotDetector(SENSITIVITY_PRESETS.normal);
    expect(drawAndRelease(short, 0, 700).events).toHaveLength(0);

    const enough = new AutoShotDetector(SENSITIVITY_PRESETS.normal);
    expect(drawAndRelease(enough, 0, 850).events).toHaveLength(1);
  });
});

describe("放箭判斷：只用水平距離", () => {
  it("手向下離開下巴、但水平唔向後：唔算放箭", () => {
    const detector = new AutoShotDetector(SENSITIVITY_PRESETS.normal);
    detector.push(frame(0, ANCHOR_POSE));
    const held = detector.push(frame(900, ANCHOR_POSE));
    expect(held.phase).toBe("anchored");

    // 手垂直向下移（y 由 0.43 落到 0.68），水平位置幾乎冇變。
    const dropped = archerPose({ hand: { x: 0.66, y: 0.68 } });
    let result = detector.push(frame(1000, dropped));
    expect(result.events).toHaveLength(0);
    result = detector.push(frame(1100, dropped));
    expect(result.events).toHaveLength(0);
    result = detector.push(frame(1200, dropped));
    expect(result.events).toHaveLength(0);
    expect(result.phase).toBe("anchored");
  });

  it("水平向後掠過頸線：即刻當放箭，唔理手掌高低", () => {
    const detector = new AutoShotDetector(SENSITIVITY_PRESETS.normal);
    detector.push(frame(0, ANCHOR_POSE));
    detector.push(frame(900, ANCHOR_POSE));

    // 手水平向後移到頸後，高度同下巴相若（垂直方向冇大變化）。
    const behindNeck = archerPose({ hand: { x: 0.8, y: 0.42 }, elbow: { x: 0.9, y: 0.43 } });
    const result = detector.push(frame(1000, behindNeck));
    expect(result.events).toHaveLength(1);
    expect(result.events[0].angles).toEqual(ANGLES);
  });
});

describe("防重複計箭", () => {
  it("同一次動作只會計一支；要等拉弦手離開頸後、過咗最短間隔才可以再計", () => {
    const detector = new AutoShotDetector(SENSITIVITY_PRESETS.normal);
    detector.push(frame(0, ANCHOR_POSE));
    detector.push(frame(900, ANCHOR_POSE));
    const first = detector.push(frame(1000, RELEASED_POSE));
    expect(first.events).toHaveLength(1);

    // 手繼續留在頸後：唔可以再計。
    expect(detector.push(frame(1100, RELEASED_POSE)).events).toHaveLength(0);
    expect(detector.push(frame(1400, RELEASED_POSE)).events).toHaveLength(0);
    // 手返到下巴、再開弓，但距離上一次計箭未夠最短間隔：都唔會即刻再計。
    detector.push(frame(1500, ANCHOR_POSE));
    detector.push(frame(2300, ANCHOR_POSE));
    expect(detector.push(frame(2400, RELEASED_POSE)).events).toHaveLength(0);
    // 過咗最短間隔之後，正常再計一支。
    detector.push(frame(4600, ANCHOR_POSE));
    detector.push(frame(5400, ANCHOR_POSE));
    expect(detector.push(frame(5500, RELEASED_POSE)).events).toHaveLength(1);
  });
});
