/**
 * 自動數箭：由鏡頭嘅骨架序列判斷「開弓 → 放箭完成」，一支一支自動計。
 *
 * 判斷依據（跟真實射箭動作；側面或者斜側面都適用）：
 *   1. 滿弓 ANCHOR ＝ 拉弦手嘅手腕停喺**下巴**：同下巴嘅距離細過約 0.8 個肩寬，
 *      位置喺頸線以上、未過頸線。
 *   2. 呢個姿勢要穩定 minAnchorMs 先算數（拉弓途中、摸面、托頭都會被排除）。
 *   3. 放箭完成 ＝ 拉弦手向後掠過**頸線**、並且已經離開下巴
 *      （＝跟手 follow-through）。呢個就係「完成一支箭」嘅根據。
 *   4. 後備判斷：向後速度夠快而且離開咗下巴，一樣當放箭
 *      （慢慢放低弓唔會計；有啲射手放箭後隻手垂低，唔會漏）。
 *   5. 記住放箭前最後一次量到嘅關節角度，就係呢支箭嘅讀數。
 *
 * 全部距離都用「肩寬」做單位、角度用「頭軸 × 肩線」砌出嚟嘅平面座標計，
 * 所以射手企遠企近、鏡頭擺左擺右都唔會影響判斷。
 */
import type { MeasuredAngles } from "./angles";
import {
  readDrawHand,
  type DrawHandReading,
  type PoseLandmark,
  type PoseSide,
} from "./pose";

/* MediaPipe Pose 嘅骨架索引。 */
const NOSE = 0;
const JOINTS = {
  left: { shoulder: 11, elbow: 13, wrist: 15, otherShoulder: 12, otherElbow: 14, otherWrist: 16 },
  right: { shoulder: 12, elbow: 14, wrist: 16, otherShoulder: 11, otherElbow: 13, otherWrist: 15 },
} as const;

/** 滿弓時手腕同下巴嘅距離上限（肩寬倍數）。 */
const ANCHOR_CHIN_DISTANCE = 0.8;
/** 滿弓時手腕唔可以低過頸線幾多（肩寬倍數）。只做粗略防呆：手擺到腰位唔算滿弓。 */
const ANCHOR_MIN_HEIGHT = -0.6;
/** 滿弓時手腕未過頸線（肩寬倍數）。 */
const ANCHOR_MIN_FORWARD = -0.55;
/** 持弓手肘最小角度：只係防「手都冇伸出嚟」嘅情況，量唔到就唔理。 */
const BOW_ARM_ELBOW_MIN = 60;
/** 人要夠近：兩肩距離最小像素比。 */
const MIN_SHOULDER_SCALE = 0.012;
/** 骨架點最低可見度。 */
const MIN_VISIBILITY = 0.4;
/** 鏡頭每格都有雜訊：連續幾格睇唔到滿弓先當離開。 */
const GRACE_FRAMES = 3;

export type Sensitivity = "low" | "normal" | "high";

export type AutoShotConfig = {
  /** 滿弓要穩定幾久先算（ms）。 */
  minAnchorMs: number;
  /** 滿弓之後幾久冇放箭就唔算（ms）。 */
  anchorTimeoutMs: number;
  /** 計完一支之後嘅冷卻（ms）。 */
  cooldownMs: number;
  /** 拉弦手要過頸線幾多先算「頸後」（肩寬倍數，負數；純水平）。 */
  releaseForward: number;
  /** 相對滿弓位置，拉弦手要水平向後移幾多先算放箭（肩寬倍數）。 */
  releaseBackward: number;
  /** 兩支箭之間嘅最短間隔（毫秒）：防止同一次動作被重複計算。 */
  minShotIntervalMs: number;
  /** 後備：向後速度門檻（肩寬／秒）。 */
  releaseSpeed: number;
};

/** 三檔靈敏度：動作快／想敏感可以用「高」，誤計多就用「低」。 */
export const SENSITIVITY_PRESETS: Record<Sensitivity, AutoShotConfig> = {
  low: {
    minAnchorMs: 1200,
    anchorTimeoutMs: 12000,
    cooldownMs: 3000,
    releaseForward: -0.55,
    releaseBackward: 0.34,
    minShotIntervalMs: 4000,
    releaseSpeed: 1.2,
  },
  normal: {
    // 標準規則：滿弓（手喺下巴）要穩定 0.8 秒以上，之後嘅放箭先算一支箭。
    minAnchorMs: 800,
    anchorTimeoutMs: 12000,
    cooldownMs: 2500,
    releaseForward: -0.45,
    releaseBackward: 0.28,
    minShotIntervalMs: 3500,
    releaseSpeed: 0.9,
  },
  high: {
    minAnchorMs: 450,
    anchorTimeoutMs: 10000,
    cooldownMs: 2000,
    releaseForward: -0.35,
    releaseBackward: 0.2,
    minShotIntervalMs: 2500,
    releaseSpeed: 0.6,
  },
};

export const SENSITIVITY_LABELS: Record<Sensitivity, string> = {
  low: "低（要穩定 1.2 秒，最穩陣）",
  normal: "中（標準：穩定 0.8 秒）",
  high: "高（只要 0.45 秒，反應快但可能誤計）",
};

export type AutoShotFrame = {
  /** 由開始偵測起計嘅毫秒（單調遞增）。 */
  t: number;
  landmarks: PoseLandmark[];
  /** 量度緊嗰邊嘅三個關節角度（由 usePoseDetection 提供）。 */
  angles: MeasuredAngles;
  /** 三個關節都有數值先可以判斷一支箭。 */
  usable: boolean;
};

export type AutoShotEvent = {
  t: number;
  /** 放箭前（滿弓時）最後一次量到嘅角度。 */
  angles: MeasuredAngles;
};

export type AutoPhase = "idle" | "anchoring" | "anchored" | "cooldown";

/** 拉弦手而家喺邊：下巴 = 滿弓中，頸後 = 放箭完成。 */
export type DrawHandSignal = {
  side: PoseSide;
  zone: "chin" | "behind" | "other";
  neckAngle: number;
  chinDistance: number;
  forward: number;
};

export type AutoShotResult = {
  phase: AutoPhase;
  /** 今次 push 判斷到嘅新箭（通常 0，放箭嗰下會係 1）。 */
  events: AutoShotEvent[];
  /** 放箭嗰下如果角度唔齊，就會喺度講明「睇唔清，冇計」。 */
  skipped: "unclear" | null;
  /** 未見到人／人太細。 */
  noPose: boolean;
  /** 拉弦手現況（顯示用：下巴／頸後）。 */
  drawHand: DrawHandSignal | null;
};

function dist(a: PoseLandmark, b: PoseLandmark): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** 頂點 b 嘅角度（度），0–180。 */
function angleAt(a: PoseLandmark, b: PoseLandmark, c: PoseLandmark): number {
  const v1x = a.x - b.x;
  const v1y = a.y - b.y;
  const v2x = c.x - b.x;
  const v2y = c.y - b.y;
  const n1 = Math.hypot(v1x, v1y);
  const n2 = Math.hypot(v2x, v2y);
  if (n1 === 0 || n2 === 0) return 0;
  const cos = Math.min(1, Math.max(-1, (v1x * v2x + v1y * v2y) / (n1 * n2)));
  return (Math.acos(cos) * 180) / Math.PI;
}

function pick(landmarks: PoseLandmark[], index: number): PoseLandmark | null {
  const point = landmarks[index];
  if (!point) return null;
  return (point.visibility ?? 1) >= MIN_VISIBILITY ? point : null;
}

export class AutoShotDetector {
  private config: AutoShotConfig;
  private phase: AutoPhase = "idle";
  private anchorStart: number | null = null;
  private anchorSide: PoseSide | null = null;
  /** 滿弓時嘅基準：用來比較拉弦手向後移咗幾多。 */
  private anchorReading: DrawHandReading | null = null;
  /** 上一次計箭嘅時間（毫秒）＋係唔係要等拉弦手離開頸後先再計。 */
  private lastEventAt: number | null = null;
  private rearmNeeded = false;
  private anchorAngles: MeasuredAngles | null = null;
  private last: { t: number; reading: Record<PoseSide, DrawHandReading | null> } | null = null;
  private cooldownUntil = 0;
  private misses = 0;

  constructor(config: AutoShotConfig = SENSITIVITY_PRESETS.normal) {
    this.config = config;
  }

  setConfig(config: AutoShotConfig): void {
    this.config = config;
  }

  /** 換人／重開鏡頭時清空狀態。 */
  reset(): void {
    this.lastEventAt = null;
    this.rearmNeeded = false;
    this.phase = "idle";
    this.anchorStart = null;
    this.anchorSide = null;
    this.anchorReading = null;
    this.anchorAngles = null;
    this.last = null;
    this.cooldownUntil = 0;
    this.misses = 0;
  }

  getPhase(): AutoPhase {
    return this.phase;
  }

  push(frame: AutoShotFrame): AutoShotResult {
    const empty = (phase: AutoPhase, hint?: Partial<AutoShotResult>): AutoShotResult => ({
      phase,
      events: [],
      skipped: null,
      noPose: false,
      drawHand: null,
      ...hint,
    });

    const { landmarks } = frame;
    const nose = pick(landmarks, NOSE);
    const scale = (() => {
      const left = pick(landmarks, JOINTS.left.shoulder);
      const right = pick(landmarks, JOINTS.right.shoulder);
      return left && right ? dist(left, right) : 0;
    })();

    // 冷卻期間唔會計新箭。
    if (this.phase === "cooldown") {
      if (frame.t < this.cooldownUntil) return empty("cooldown");
      this.phase = "idle";
      this.anchorStart = null;
      this.anchorSide = null;
      this.anchorReading = null;
    }

    // 睇唔到人／人太細：唔累積狀態，等下次。
    if (!nose || scale < MIN_SHOULDER_SCALE) {
      this.phase = "idle";
      this.anchorStart = null;
      this.anchorSide = null;
      this.anchorReading = null;
      this.last = null;
      return empty("idle", { noPose: true });
    }

    const readings: Record<PoseSide, DrawHandReading | null> = {
      left: readDrawHand(landmarks, "left"),
      right: readDrawHand(landmarks, "right"),
    };

    // 邊一邊似拉弦手：手腕停喺下巴。兩邊都似就用固定次序（右先）。
    const anchorSide = (["right", "left"] as PoseSide[]).find(side => {
      const reading = readings[side];
      return reading !== null && this.atAnchor(landmarks, side, reading);
    });

    // 拉弦手離開頸後（返到下巴、或者放低弓）之後，先可以再計下一支箭。
    // 放喺呢度係因為冷卻期間都要判斷，否則手一直留喺頸後就永遠唔會重新武裝。
    if (this.rearmNeeded) {
      const atChin = anchorSide !== undefined;
      const stillBehind = (["right", "left"] as PoseSide[]).some(side => {
        const reading = readings[side];
        return reading !== null && this.zoneOf(reading) === "behind";
      });
      if (atChin || !stillBehind) this.rearmNeeded = false;
    }

    const signal = (side: PoseSide): DrawHandSignal | null => {
      const reading = readings[side];
      if (!reading) return null;
      return {
        side,
        zone: this.zoneOf(reading),
        neckAngle: reading.neckAngle,
        chinDistance: reading.chinDistance,
        forward: reading.forward,
      };
    };

    if (this.phase === "idle" || this.phase === "anchoring") {
      if (!anchorSide) {
        this.misses += 1;
        if (this.misses > GRACE_FRAMES) {
          this.phase = "idle";
          this.anchorStart = null;
          this.anchorSide = null;
          this.anchorReading = null;
        }
        this.last = { t: frame.t, reading: readings };
        return empty(this.phase, { drawHand: this.bestSignal(signal) });
      }

      this.misses = 0;
      if (this.anchorStart === null || this.anchorSide !== anchorSide) {
        // 新一次開弓：記低呢一刻嘅基準（手喺下巴）。
        this.anchorStart = frame.t;
        this.anchorSide = anchorSide;
        this.anchorReading = readings[anchorSide] ?? null;
        this.anchorAngles = frame.usable ? { ...frame.angles } : null;
        this.phase = "anchoring";
      } else {
        if (frame.usable) this.anchorAngles = { ...frame.angles };
        if (frame.t - this.anchorStart >= this.config.minAnchorMs) this.phase = "anchored";
      }
      this.last = { t: frame.t, reading: readings };
      return empty(this.phase, { drawHand: signal(anchorSide) });
    }

    // 滿弓：等拉弦手向後掠過頸線 = 放箭完成。
    if (this.phase === "anchored" && this.anchorSide) {
      const side = this.anchorSide;
      const reading = readings[side];
      const previous = this.last?.reading[side] ?? null;

      if (reading) {
        this.misses = 0;
        const dt = Math.max(1, frame.t - (this.last?.t ?? frame.t)) / 1000;
        const backSpeed = previous ? (previous.forward - reading.forward) / dt : 0;
        // 純水平判斷：同滿弓嗰一刻比較，拉弦手向後水平移咗幾多。
        const movedBackBy = this.anchorReading
          ? this.anchorReading.forward - reading.forward
          : 0;
        // 未有滿弓基準（未成功認定 anchor）時唔可以用「相對後移量」做條件，
        // 否則一有風吹草動就永遠都記唔到箭。
        const movedEnough =
          this.anchorReading === null || movedBackBy >= this.config.releaseBackward;

        // 主要判斷：手腕水平移到頸線後面，而且真係向後移咗。
        const behindNeck = reading.forward <= this.config.releaseForward && movedEnough;
        // 後備判斷：水平向後速度夠快（放箭好快，未必等到過頸線就已經冷卻）。
        const fastBack =
          backSpeed >= this.config.releaseSpeed &&
          (this.anchorReading === null ||
            movedBackBy >= this.config.releaseBackward * 0.7);

        // 除咗要重新武裝，仲要過咗最短間隔，避免同一次動作被重複計算。
        const sinceLastEvent = this.lastEventAt === null ? Infinity : frame.t - this.lastEventAt;
        const readyToCount = this.rearmNeeded === false && sinceLastEvent >= this.config.minShotIntervalMs;

        if ((behindNeck || fastBack) && readyToCount) {
          const events: AutoShotEvent[] = this.anchorAngles
            ? [{ t: frame.t, angles: { ...this.anchorAngles } }]
            : [];
          this.phase = "cooldown";
          this.rearmNeeded = true;
          this.lastEventAt = frame.t;
          this.cooldownUntil = frame.t + this.config.cooldownMs;
          this.anchorStart = null;
          this.anchorSide = null;
          this.anchorReading = null;
          this.last = { t: frame.t, reading: readings };
          return {
            phase: "cooldown",
            events,
            skipped: events.length === 0 ? "unclear" : null,
            noPose: false,
            drawHand: signal(side),
          };
        }

        if (frame.usable) this.anchorAngles = { ...frame.angles };
      } else {
        this.misses += 1;
      }

      const timedOut =
        this.anchorStart !== null && frame.t - this.anchorStart > this.config.anchorTimeoutMs;
      const wandered = !anchorSide && this.misses > GRACE_FRAMES;
      if (timedOut || wandered) {
        // 慢慢放低弓／企太耐：當冇射過。
        this.phase = "idle";
        this.anchorStart = null;
        this.anchorSide = null;
        this.anchorReading = null;
        this.misses = 0;
      }

      this.last = { t: frame.t, reading: readings };
      return empty(this.phase, { drawHand: signal(side) });
    }

    this.last = { t: frame.t, reading: readings };
    return empty(this.phase, { drawHand: this.bestSignal(signal) });
  }

  /** 拉弦手喺唔喺下巴：距離夠近、喺頸線以上、未過頸線，而且持弓手有伸出去。 */
  private atAnchor(
    landmarks: PoseLandmark[],
    side: PoseSide,
    reading: DrawHandReading,
  ): boolean {
    if (reading.chinDistance > ANCHOR_CHIN_DISTANCE) return false;
    if (reading.height < ANCHOR_MIN_HEIGHT) return false;
    if (reading.forward < ANCHOR_MIN_FORWARD) return false;

    // 持弓手（另一邊）要伸得直少少：擋走「摸面／托頭」。
    // 呢個位成日被弓遮住或者影唔到，所以量唔到就唔否決。
    const joints = JOINTS[side];
    const otherShoulder = pick(landmarks, joints.otherShoulder);
    const otherElbow = pick(landmarks, joints.otherElbow);
    const otherWrist = pick(landmarks, joints.otherWrist);
    if (otherShoulder && otherElbow && otherWrist) {
      if (angleAt(otherShoulder, otherElbow, otherWrist) < BOW_ARM_ELBOW_MIN) return false;
    }
    return true;
  }

  private zoneOf(reading: DrawHandReading): DrawHandSignal["zone"] {
    // 頸後＝水平上過咗頸線（pure 水平判斷，唔理手掌高低）。
    if (reading.forward <= this.config.releaseForward) return "behind";
    if (reading.chinDistance <= ANCHOR_CHIN_DISTANCE && reading.forward >= ANCHOR_MIN_FORWARD) {
      return "chin";
    }
    return "other";
  }

  /** 未鎖定拉弦手時，顯示最似嗰邊（手最接近下巴嗰邊）。 */
  private bestSignal(
    signal: (side: PoseSide) => DrawHandSignal | null,
  ): DrawHandSignal | null {
    const right = signal("right");
    const left = signal("left");
    if (!right) return left;
    if (!left) return right;
    return left.chinDistance < right.chinDistance ? left : right;
  }
}
