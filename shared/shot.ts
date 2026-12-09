/**
 * 「一支箭算唔算有效練習」嘅唯一判斷來源。
 *
 * 前端即時預覽同伺服器最終判斷都用呢度嘅函式，兩邊規則一定一致；
 * 伺服器仍然會用自己嘅 joints 重新判斷，唔信前端傳上嚟嘅結果。
 */

export type ShotAngleRule = {
  angle: number;
  minAngle: number;
  maxAngle: number;
};

/** 角度係唔係落喺 range 之內（包含上下限本身）。 */
export function isAngleInRange(angle: number, minAngle: number, maxAngle: number): boolean {
  return angle >= minAngle && angle <= maxAngle;
}

/**
 * 全部關節角度都喺 range 內 = success（有效練習）。
 * 只要有任何一個關節 out of range 就當 fail，唔計入有效練習；
 * 一個關節都冇（未輸入齊）亦唔算成功。
 */
export function isShotSuccessful(angles: ShotAngleRule[]): boolean {
  if (angles.length === 0) return false;
  return angles.every(item => isAngleInRange(item.angle, item.minAngle, item.maxAngle));
}

/** 由一組角度抽出 out of range 嘅關節（用嚟顯示原因）。 */
export function pickOutOfRange<T extends ShotAngleRule>(angles: T[]): T[] {
  return angles.filter(item => !isAngleInRange(item.angle, item.minAngle, item.maxAngle));
}
