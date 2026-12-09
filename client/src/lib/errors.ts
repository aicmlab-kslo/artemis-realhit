import { TRPCClientError } from "@trpc/client";
import { tr } from "@shared/i18n";

/**
 * 將 tRPC 錯誤轉成人睇得明嘅中文。
 * 伺服器嘅驗證訊息係中文；zod 嘅輸入錯誤係 JSON 陣列，要抽第一條出嚟。
 */
export function errorMessage(
  error: unknown,
  fallback = tr("出了點問題，請再試一次。"),
): string {
  // 本機模式：錯誤係普通 Error，直接顯示入面嘅中文訊息。
  if (error instanceof Error && !(error instanceof TRPCClientError)) {
    return error.message.trim().length > 0 ? tr(error.message) : fallback;
  }
  if (!(error instanceof TRPCClientError)) return fallback;

  const raw = error.message ?? "";

  // 登入狀態過期：講清楚要重新登入，而唔係原文（可能係英文）。
  const code = (error.data as { code?: string } | null | undefined)?.code;
  if (code === "UNAUTHORIZED") return tr("登入狀態已過期，請重新登入。");

  if (raw.trim().startsWith("[")) {
    try {
      const parsed = JSON.parse(raw) as { message?: string }[];
      const first = parsed.find(item => typeof item?.message === "string");
      if (first?.message) return first.message;
    } catch {
      // 唔係 JSON 就用原文
    }
  }

  if (raw.length === 0) return fallback;
  return raw;
}
