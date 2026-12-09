/**
 * MediaPipe Pose 可以量度嘅關節角度目錄。
 *
 * 每個角度都係「三點夾角」：頂點（vertex）＝中間嗰個 landmark，
 * 即 `points = [a, b, c]` 代表 a — **b** — c 嘅夾角，計出嚟一定係
 * 0–180°（＝ACUTE／鈍角嘅細邊，即永遠 ≤180°）。
 *
 * 例：左肩關節＝landmarks 12（右肩）、11（左肩）、13（左肘），
 * 頂點係左肩 11，即係「肩線（左右肩連線）同左上臂」嘅夾角。
 *
 * 呢個目錄係唯一嘅來源：設定頁只可以喺呢度揀（唔可以自己打名、唔可以重複），
 * 伺服器亦用同一個目錄驗證，保證「量度方式」前後一致。
 * 完整計算方式見專案根目錄 `ANGLES.md`。
 */

import type { PoseLandmark } from "./pose";
import { tr } from "./i18n";
import { MIN_TORSO_VISIBILITY, MIN_VISIBILITY } from "./pose";

export type AngleId =
  | "left_shoulder_line"
  | "right_shoulder_line"
  | "left_shoulder_trunk"
  | "right_shoulder_trunk"
  | "left_elbow"
  | "right_elbow"
  | "left_wrist"
  | "right_wrist"
  | "left_hip_line"
  | "right_hip_line"
  | "left_hip_trunk"
  | "right_hip_trunk"
  | "left_knee"
  | "right_knee"
  | "left_ankle"
  | "right_ankle";

/** 分組：用嚟喺設定頁分開顯示。 */
export type AngleGroup = "shoulder" | "arm" | "leg";

/**
 * 量到嘅角度數值：只會有「量得到」嘅項目（度數）。
 * 偵測每格都可能只得部分關節量得到，所以係 Partial。
 */
export type MeasuredAngles = Partial<Record<AngleId, number>>;

export const ANGLE_GROUP_LABELS: Record<AngleGroup, string> = {
  shoulder: "肩關節",
  arm: "手（肘／手腕）",
  leg: "下肢（髖／膝／腳踝）",
};

export type AngleDef = {
  id: AngleId;
  /** 短名（顯示用），例如「左肩」。 */
  short: string;
  /** 完整名稱，例如「左肩關節（肩線–上臂）」。 */
  label: string;
  group: AngleGroup;
  /** [a, b, c]：頂點係 b。 */
  points: [number, number, number];
  /** 計算方式（人話）。 */
  formula: string;
};

/**
 * MediaPipe Pose landmark 索引（同官方定義一致）：
 * 0 鼻、7/8 耳、9/10 嘴角、11/12 左右肩、13/14 左右肘、15/16 左右手腕、
 * 19/20 左右食指、23/24 左右髖、25/26 左右膝、27/28 左右腳踝、31/32 左右腳掌前端。
 */
export const ANGLE_DEFS: AngleDef[] = [
  {
    id: "left_shoulder_line",
    short: "左肩",
    label: "左肩關節（肩線–上臂）",
    group: "shoulder",
    points: [12, 11, 13],
    formula: "landmarks 12 → 11 → 13（右肩 → 左肩 → 左肘），頂點為左肩",
  },
  {
    id: "right_shoulder_line",
    short: "右肩",
    label: "右肩關節（肩線–上臂）",
    group: "shoulder",
    points: [11, 12, 14],
    formula: "landmarks 11 → 12 → 14（左肩 → 右肩 → 右肘），頂點為右肩",
  },
  {
    id: "left_shoulder_trunk",
    short: "左肩（軀幹）",
    label: "左肩關節（軀幹–上臂）",
    group: "shoulder",
    points: [23, 11, 13],
    formula: "landmarks 23 → 11 → 13（左髖 → 左肩 → 左肘），頂點為左肩",
  },
  {
    id: "right_shoulder_trunk",
    short: "右肩（軀幹）",
    label: "右肩關節（軀幹–上臂）",
    group: "shoulder",
    points: [24, 12, 14],
    formula: "landmarks 24 → 12 → 14（右髖 → 右肩 → 右肘），頂點為右肩",
  },
  {
    id: "left_elbow",
    short: "左肘",
    label: "左肘關節",
    group: "arm",
    points: [11, 13, 15],
    formula: "landmarks 11 → 13 → 15（左肩 → 左肘 → 左手腕），頂點為左肘",
  },
  {
    id: "right_elbow",
    short: "右肘",
    label: "右肘關節",
    group: "arm",
    points: [12, 14, 16],
    formula: "landmarks 12 → 14 → 16（右肩 → 右肘 → 右手腕），頂點為右肘",
  },
  {
    id: "left_wrist",
    short: "左手腕",
    label: "左手腕關節",
    group: "arm",
    points: [13, 15, 19],
    formula: "landmarks 13 → 15 → 19（左肘 → 左手腕 → 左食指），頂點為左手腕",
  },
  {
    id: "right_wrist",
    short: "右手腕",
    label: "右手腕關節",
    group: "arm",
    points: [14, 16, 20],
    formula: "landmarks 14 → 16 → 20（右肘 → 右手腕 → 右食指），頂點為右手腕",
  },
  {
    id: "left_hip_line",
    short: "左髖",
    label: "左髖關節（骨盆線–大腿）",
    group: "leg",
    points: [24, 23, 25],
    formula: "landmarks 24 → 23 → 25（右髖 → 左髖 → 左膝），頂點為左髖",
  },
  {
    id: "right_hip_line",
    short: "右髖",
    label: "右髖關節（骨盆線–大腿）",
    group: "leg",
    points: [23, 24, 26],
    formula: "landmarks 23 → 24 → 26（左髖 → 右髖 → 右膝），頂點為右髖",
  },
  {
    id: "left_hip_trunk",
    short: "左髖（軀幹）",
    label: "左髖關節（軀幹–大腿）",
    group: "leg",
    points: [11, 23, 25],
    formula: "landmarks 11 → 23 → 25（左肩 → 左髖 → 左膝），頂點為左髖",
  },
  {
    id: "right_hip_trunk",
    short: "右髖（軀幹）",
    label: "右髖關節（軀幹–大腿）",
    group: "leg",
    points: [12, 24, 26],
    formula: "landmarks 12 → 24 → 26（右肩 → 右髖 → 右膝），頂點為右髖",
  },
  {
    id: "left_knee",
    short: "左膝",
    label: "左膝關節",
    group: "leg",
    points: [23, 25, 27],
    formula: "landmarks 23 → 25 → 27（左髖 → 左膝 → 左腳踝），頂點為左膝",
  },
  {
    id: "right_knee",
    short: "右膝",
    label: "右膝關節",
    group: "leg",
    points: [24, 26, 28],
    formula: "landmarks 24 → 26 → 28（右髖 → 右膝 → 右腳踝），頂點為右膝",
  },
  {
    id: "left_ankle",
    short: "左腳踝",
    label: "左腳踝關節",
    group: "leg",
    points: [25, 27, 31],
    formula: "landmarks 25 → 27 → 31（左膝 → 左腳踝 → 左腳掌前端），頂點為左腳踝",
  },
  {
    id: "right_ankle",
    short: "右腳踝",
    label: "右腳踝關節",
    group: "leg",
    points: [26, 28, 32],
    formula: "landmarks 26 → 28 → 32（右膝 → 右腳踝 → 右腳掌前端），頂點為右腳踝",
  },
];

const DEF_BY_ID = new Map<AngleId, AngleDef>(ANGLE_DEFS.map(def => [def.id, def]));

export const ANGLE_IDS: AngleId[] = ANGLE_DEFS.map(def => def.id);

/** 同一個清單，但係 tuple 型別（畀 zod 嘅 enum 用）。 */
export const ANGLE_ID_LIST = ANGLE_IDS as [AngleId, ...AngleId[]];

/** 由任何字串安全地轉成有效嘅角度代號（舊資料／未設定都當 null）。 */
/** 分組名（顯示用）。 */
export function angleGroupLabel(group: AngleGroup): string {
  return tr(ANGLE_GROUP_LABELS[group]);
}

export function parseAngleId(value: string | null | undefined): AngleId | null {
  return value && DEF_BY_ID.has(value as AngleId) ? (value as AngleId) : null;
}

export function angleDef(id: AngleId): AngleDef | undefined {
  return DEF_BY_ID.get(id);
}

export function angleLabel(id: AngleId): string {
  return tr(DEF_BY_ID.get(id)?.label ?? id);
}

export function angleShort(id: AngleId): string {
  return tr(DEF_BY_ID.get(id)?.short ?? id);
}

/** 髖部成日被衫／腰帶遮住；腳掌成日走出鏡頭，可以寬鬆少少。 */
function visibilityThreshold(index: number): number {
  if (index === 23 || index === 24) return MIN_TORSO_VISIBILITY;
  if (index >= 27) return 0.35;
  return MIN_VISIBILITY;
}

function usablePoint(landmarks: PoseLandmark[], index: number): PoseLandmark | null {
  const point = landmarks[index];
  if (!point) return null;
  return (point.visibility ?? 1) >= visibilityThreshold(index) ? point : null;
}

/** 三點夾角（頂點 b），永遠 0–180°；有一點睇唔清或者重叠就回 null。 */
export function computeAngle(landmarks: PoseLandmark[], def: AngleDef): number | null {
  const [aIndex, vertexIndex, cIndex] = def.points;
  const a = usablePoint(landmarks, aIndex);
  const vertex = usablePoint(landmarks, vertexIndex);
  const c = usablePoint(landmarks, cIndex);
  if (!a || !vertex || !c) return null;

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

/** 一次過計幾個角度；睇唔到嘅角度唔會出現喺結果（＝當作量唔到）。 */
export function computeAngles(
  landmarks: PoseLandmark[],
  ids: AngleId[],
): Partial<Record<AngleId, number>> {
  const result: Partial<Record<AngleId, number>> = {};
  for (const id of ids) {
    const def = DEF_BY_ID.get(id);
    if (!def) continue;
    const value = computeAngle(landmarks, def);
    if (value !== null) result[id] = value;
  }
  return result;
}

/** 所選角度用到嘅 landmarks 平均可見度（0–1）：用嚟講「偵測信心」。 */
export function anglesConfidence(landmarks: PoseLandmark[], ids: AngleId[]): number {
  const seen = new Set<number>();
  for (const id of ids) {
    const def = DEF_BY_ID.get(id);
    if (!def) continue;
    def.points.forEach(index => seen.add(index));
  }
  if (seen.size === 0) return 0;

  let total = 0;
  for (const index of seen) total += landmarks[index]?.visibility ?? 0;
  return total / seen.size;
}
