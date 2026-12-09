/**
 * 前後端共用嘅業務資料形狀。伺服器回傳嘅物件一律符合呢啲型別。
 * （`shared/types.ts` 係範本原有嘅統一轉出口，保持原狀。）
 */

import { parseAngleId, type AngleId } from "./angles";

/** 登入咗嘅射手身分（只暴露需要嘅欄位）。 */
export type ArcherProfile = {
  id: number;
  username: string;
};

/** 一個關節點同佢嘅可接受角度範圍。 */
export type JointRange = {
  id: number;
  name: string;
  /** 下限（度）。 */
  minAngle: number;
  /** 上限（度）。 */
  maxAngle: number;
  /** 射手有冇真正設定過；false = 仲用緊預設值。 */
  rangeConfigured: boolean;
  /** 鏡頭量度邊個角度（MediaPipe 三點夾角）自動填入。「none」= 只可以手動輸入。 */
  angleId: AngleId | "none";
};

/** 由 DB 舊資料安全地轉成角度代號（唔認識嘅舊代號一律當「手動輸入」）。 */
export function parseStoredAngleId(value: string | null | undefined): AngleId | "none" {
  return parseAngleId(value) ?? "none";
}

/** 一支箭入面，某個關節點嘅讀數同判斷結果。 */
export type ShotAngleDetail = {
  jointName: string;
  angle: number;
  /** 呢一箭當時所用嘅範圍（快照）。 */
  minAngle: number;
  maxAngle: number;
  inRange: boolean;
};

/** 一支箭嘅完整紀錄。 */
export type ShotRecord = {
  id: number;
  /** ISO 時間字串（伺服器時間）。 */
  shotAt: string;
  isSuccess: boolean;
  angles: ShotAngleDetail[];
  /** 手動輸入定係鏡頭自動偵測。 */
  source: ShotSource;
};

/** 一支箭點嚟：射手自己入，定係鏡頭自動計。 */
export type ShotSource = "manual" | "auto";

/** 一段時間（例如今日、本月）嘅統計。 */
export type PeriodTotals = {
  /** 顯示用標籤，例如「今日 · 11月4日（三）」。 */
  label: string;
  from: string;
  to: string;
  totals: DayTotals;
};

/** 今日頁嘅摘要：今日同本月各射咗幾多支有效箭。 */
export type SummaryState = {
  today: PeriodTotals;
  month: PeriodTotals;
};

/** 某一日嘅統計。 */
export type DayTotals = {
  /** 香港時區日期，YYYY-MM-DD。 */
  date: string;
  total: number;
  success: number;
  fail: number;
  /** 0–1。 */
  successRate: number;
};

/** 今日計數器嘅完整狀態。 */
export type TodayState = {
  date: string;
  /** 顯示用日期，例如「11月3日（一）」。 */
  dateLabel: string;
  totals: DayTotals;
  shots: ShotRecord[];
  /** 上一支箭嘅角度，用嚟帶入下一次輸入；未射過 = null。 */
  lastShot: ShotRecord | null;
  /** 有冇關節仲未設定過 range。 */
  hasUnconfiguredJoints: boolean;
};

/** 歷史紀錄：逐日統計＋最常 out of range 嘅關節。 */
export type HistoryState = {
  from: string;
  to: string;
  days: DayTotals[];
  totals: DayTotals;
  jointOutOfRange: { jointName: string; count: number }[];
  /** 射手第一次有紀錄嘅日期（未射過 = null）。 */
  firstPracticeDate: string | null;
};

/** 新增一支箭之後回傳嘅結果。 */
export type AddShotResult = {
  shot: ShotRecord;
  today: TodayState;
};
