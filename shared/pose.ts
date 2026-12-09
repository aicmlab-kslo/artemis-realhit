/**
 * 拉弓動作嘅幾何：邊隻手、信心、平滑，同「拉弦手喺下巴／頸後」嘅判斷。
 *
 * 射手揀嘅關節角度（肩、肘、腕…）同佢哋嘅計算方式，全部喺 `shared/angles.ts`
 * 嘅目錄定義；呢個檔案只負責偵測本身要用嘅幾何。
 * 全部係純函式（只睇 x、y 平面座標），瀏覽器同測試都用同一份。
 */

export type PoseLandmark = {
  x: number;
  y: number;
  z?: number;
  visibility?: number;
};

export type PoseSide = "left" | "right";


/** MediaPipe Pose 嘅節點索引。 */
const LANDMARKS = {
  left: { shoulder: 11, elbow: 13, wrist: 15, index: 19, hip: 23, otherHip: 24 },
  right: { shoulder: 12, elbow: 14, wrist: 16, index: 20, hip: 24, otherHip: 23 },
} as const;

/** 低過呢個可見度就當睇唔清，唔好信嗰個角度。 */
export const MIN_VISIBILITY = 0.5;

/**
 * 髖部成日被衫、弓或者腰帶遮住，可見度會偏低。
 * 肩關節角度一定需要軀幹做參考，所以呢個位放寬少少，好過完全計唔到。
 */
export const MIN_TORSO_VISIBILITY = 0.25;

/** 三點夾角（頂點係 vertex），回傳 0–180°；點重叠到計唔到就回 null。 */
export function angleAt(
  a: PoseLandmark,
  vertex: PoseLandmark,
  c: PoseLandmark,
): number | null {
  const ax = a.x - vertex.x;
  const ay = a.y - vertex.y;
  const cx = c.x - vertex.x;
  const cy = c.y - vertex.y;

  const lengthA = Math.hypot(ax, ay);
  const lengthC = Math.hypot(cx, cy);
  if (lengthA < 1e-6 || lengthC < 1e-6) return null;

  const cosine = (ax * cx + ay * cy) / (lengthA * lengthC);
  const clamped = Math.min(1, Math.max(-1, cosine));
  return (Math.acos(clamped) * 180) / Math.PI;
}

function landmarkAt(landmarks: PoseLandmark[], index: number): PoseLandmark | null {
  return landmarks[index] ?? null;
}

/** 睇得清嘅節點先可以用；遮住或者走出鏡頭嘅位當「冇」。 */
function usable(
  landmark: PoseLandmark | null,
  threshold = MIN_VISIBILITY,
): PoseLandmark | null {
  if (!landmark) return null;
  return (landmark.visibility ?? 1) >= threshold ? landmark : null;
}


/** 肩／肘／腕三點嘅平均可見度：用嚟講「偵測信心」。 */
export function sideConfidence(landmarks: PoseLandmark[], side: PoseSide): number {
  const index = LANDMARKS[side];
  const points = [index.shoulder, index.elbow, index.wrist]
    .map(position => landmarkAt(landmarks, position))
    .filter((point): point is PoseLandmark => point !== null);

  if (points.length < 3) return 0;
  const total = points.reduce((sum, point) => sum + (point.visibility ?? 1), 0);
  return total / points.length;
}

/** 自動揀邊：射手邊隻手睇得清楚就用嗰邊。 */
export function pickSide(landmarks: PoseLandmark[]): PoseSide {
  return sideConfidence(landmarks, "right") >= sideConfidence(landmarks, "left")
    ? "right"
    : "left";
}

/** 角度夠唔夠可信（三點都睇得清）。 */
export function isPoseUsable(landmarks: PoseLandmark[], side: PoseSide): boolean {
  return sideConfidence(landmarks, side) >= MIN_VISIBILITY;
}

/**
 * 指數平滑：鏡頭每格嘅角度都會跳，平滑之後數字穩定，
 * 射手先睇得明、先判斷得到。
 */
export function smoothAngle(
  previous: number | null,
  next: number | null,
  factor = 0.35,
): number | null {
  if (next === null) return previous;
  if (previous === null) return next;
  return previous + (next - previous) * factor;
}

/** 顯示用：最多 1 個小數位。 */
export function roundAngle(value: number): number {
  return Math.round(value * 10) / 10;
}

/* ---------- 拉弦手嘅位置：喺下巴＝滿弓，過咗頸線去後面＝放箭完成 ---------- */

const NOSE_INDEX = 0;
const MOUTH_LEFT = 9;
const MOUTH_RIGHT = 10;
const OTHER_SHOULDER: Record<PoseSide, number> = { left: 12, right: 11 };

/**
 * 拉弦手相對「頸 → 下巴」軸嘅位置（全部距離以肩寬為單位，角度 0–180）。
 *
 * `neckAngle` 係有符號角度（度）：
 *   正數 ＝ 拉弦手喺下巴／面嗰邊（滿弓 ANCHOR）
 *   負數 ＝ 拉弦手已經過咗頸線、去咗頸後（放箭完成／跟手）
 *
 * 呢個角度係用「頭軸 × 肩線」砌出嚟嘅平面座標計，所以射手企遠企近、
 * 或者鏡頭擺左擺右都會自動適應（唔似得只用像素距離咁易受影響）。
 */
export type DrawHandReading = {
  /** 有符號角度：正＝下巴嗰邊，負＝頸後。 */
  neckAngle: number;
  /** 手腕同下巴嘅距離（肩寬倍數）。 */
  chinDistance: number;
  /** 手腕高過頸線幾多（肩寬倍數，負數＝低過頸線）。 */
  height: number;
  /** 手腕喺頸前面幾多（肩寬倍數，正數＝前面）。 */
  forward: number;
  /** 手腕喺下巴後面幾多（肩寬倍數，負數＝向後／頸後）。 */
  backOffset: number;
  /** 拉弦手肘角度（度）。 */
  elbowAngle: number | null;
};

export function readDrawHand(
  landmarks: PoseLandmark[],
  side: PoseSide,
): DrawHandReading | null {
  const index = LANDMARKS[side];
  const shoulder = usable(landmarkAt(landmarks, index.shoulder));
  const elbow = usable(landmarkAt(landmarks, index.elbow));
  const wrist = usable(landmarkAt(landmarks, index.wrist));
  const bowShoulder = usable(landmarkAt(landmarks, OTHER_SHOULDER[side]));
  const nose = usable(landmarkAt(landmarks, NOSE_INDEX));
  if (!shoulder || !elbow || !wrist || !bowShoulder || !nose) return null;

  const scale = Math.hypot(shoulder.x - bowShoulder.x, shoulder.y - bowShoulder.y);
  if (scale < 1e-6) return null;

  // 下巴：用兩個嘴角嘅中點（睇唔清就用鼻代替）。
  const mouthLeft = usable(landmarkAt(landmarks, MOUTH_LEFT));
  const mouthRight = usable(landmarkAt(landmarks, MOUTH_RIGHT));
  const chin =
    mouthLeft && mouthRight
      ? { x: (mouthLeft.x + mouthRight.x) / 2, y: (mouthLeft.y + mouthRight.y) / 2 }
      : { x: nose.x, y: nose.y };

  // 頭軸：頸 → 下巴；肩線：拉弦肩 → 持弓肩（＝射箭方向）。
  const neckX = (shoulder.x + bowShoulder.x) / 2;
  const neckY = (shoulder.y + bowShoulder.y) / 2;
  const upLength = Math.hypot(chin.x - neckX, chin.y - neckY);
  if (upLength < 1e-6) return null;
  const upX = (chin.x - neckX) / upLength;
  const upY = (chin.y - neckY) / upLength;

  const toBowX = (bowShoulder.x - shoulder.x) / scale;
  const toBowY = (bowShoulder.y - shoulder.y) / scale;

  // 垂直於頭軸、指向持弓手（即係前面）嘅單位向量。
  const project = toBowX * upX + toBowY * upY;
  const sideX = toBowX - project * upX;
  const sideY = toBowY - project * upY;
  const sideLength = Math.hypot(sideX, sideY);
  if (sideLength < 0.15) return null; // 頭軸同肩線幾乎重叠：企位唔啱，唔好猜
  const frontX = sideX / sideLength;
  const frontY = sideY / sideLength;

  const vx = wrist.x - neckX;
  const vy = wrist.y - neckY;
  const height = (vx * upX + vy * upY) / scale;
  const forward = (vx * frontX + vy * frontY) / scale;

  return {
    neckAngle: (Math.atan2(forward, height) * 180) / Math.PI,
    chinDistance: Math.hypot(wrist.x - chin.x, wrist.y - chin.y) / scale,
    height,
    forward,
    backOffset: ((wrist.x - chin.x) * toBowX + (wrist.y - chin.y) * toBowY) / scale,
    elbowAngle: angleAt(shoulder, elbow, wrist),
  };
}
