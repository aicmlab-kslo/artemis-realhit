/**
 * 香港時區嘅日期工具。純函式，前後端都用得。
 *
 * 「今日」一律以香港時區（Asia/Hong_Kong）為準，因為練習場喺香港，
 * 就算伺服器行 UTC 都要對得上射手嘅日曆。
 */

import { getLang } from "./i18n";


export const HK_TIME_ZONE = "Asia/Hong_Kong";

const WEEKDAY_LABELS = ["日", "一", "二", "三", "四", "五", "六"];
const WEEKDAY_LABELS_EN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTH_LABELS_EN = [
"Jan", "Feb", "Mar", "Apr", "May", "Jun",
"Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

/** 香港時區嘅今日日期，格式 YYYY-MM-DD。 */
export function hkDateString(date: Date = new Date()): string {
  // en-CA 會輸出 YYYY-MM-DD，唔使自己砌。
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: HK_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

/** ISO 時間字串 → 香港時間 HH:mm。 */
export function formatTimeHK(iso: string): string {
  return new Intl.DateTimeFormat("zh-HK", {
    timeZone: HK_TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(iso));
}

function parse(dateStr: string): { year: number; month: number; day: number } {
  const [year, month, day] = dateStr.split("-").map(Number);
  return { year, month, day };
}

/**
 * 係唔係真日曆日期（YYYY-MM-DD）。
 * 光靠 regex 會連「2026-13-45」都收貨，所以再對一次回彈出嚟嘅年月日。
 */
export function isValidDateString(dateStr: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const { year, month, day } = parse(dateStr);
  const probe = new Date(Date.UTC(year, month - 1, day));
  return (
    probe.getUTCFullYear() === year &&
    probe.getUTCMonth() === month - 1 &&
    probe.getUTCDate() === day
  );
}

/** YYYY-MM-DD → 「11月3日（一）」／英文「3 Nov (Mon)」 */
export function formatDateLabel(dateStr: string, lang = getLang()): string {
const { year, month, day } = parse(dateStr);
const index = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
if (lang === "en") return `${day} ${MONTH_LABELS_EN[month - 1]} (${WEEKDAY_LABELS_EN[index]})`;
return `${month}月${day}日（${WEEKDAY_LABELS[index]}）`;
}

/** YYYY-MM-DD → 「11/3」 */
export function formatDateShort(dateStr: string): string {
  const { month, day } = parse(dateStr);
  return `${month}/${day}`;
}

/** 喺 YYYY-MM-DD 上加減日數（用 UTC 運算避免夏令時間問題）。 */
export function addDays(dateStr: string, days: number): string {
  const { year, month, day } = parse(dateStr);
  const base = new Date(Date.UTC(year, month - 1, day + days));
  return base.toISOString().slice(0, 10);
}

/** 由 endDate 起倒數 count 日，回傳由舊到新嘅日期陣列。 */
export function lastNDates(count: number, endDate: string): string[] {
  const dates: string[] = [];
  for (let i = count - 1; i >= 0; i -= 1) {
    dates.push(addDays(endDate, -i));
  }
  return dates;
}

/** 數字顯示：最多 1 個小數位，唔要無意義嘅 .0 */
export function formatAngle(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

/** 成功率 0–1 → 「82%」 */
export function formatRate(rate: number): string {
  return `${Math.round(rate * 100)}%`;
}

/** 某日所屬月份嘅第一日（YYYY-MM-DD）。 */
export function monthStart(dateStr: string): string {
  const { year, month } = parse(dateStr);
  return `${year}-${String(month).padStart(2, "0")}-01`;
}

/** 顯示用月份標籤：「2026年11月」／英文「Nov 2026」。 */
export function monthLabel(dateStr: string, lang = getLang()): string {
const { year, month } = parse(dateStr);
if (lang === "en") return `${MONTH_LABELS_EN[month - 1]} ${year}`;
return `${year}年${month}月`;
}
