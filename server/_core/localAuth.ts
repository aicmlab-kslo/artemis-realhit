import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { parse as parseCookieHeader } from "cookie";
import type { Request } from "express";
import { SESSION_COOKIE_NAME, SESSION_TTL_MS } from "@shared/const";
import type { User } from "../../drizzle/schema";
import * as db from "../db";

/**
 * 本應用自己嘅帳號系統：用戶名＋密碼。
 *
 * 練習場入面射手未必有平台帳號，所以唔用 OAuth。session 係一組隨機
 * token，存喺資料庫（可以即時撤銷），同時經 cookie 同 localStorage→
 * Bearer header 兩條路送出，令嵌入式 Preview 被第三方 cookie 政策
 * 封鎖時仍然維持登入。
 */

const SCRYPT_KEYLEN = 64;
const SCRYPT_SALT_BYTES = 16;

/** 密碼 → `scrypt$salt$hash`。 */
export function hashPassword(password: string): string {
  const salt = randomBytes(SCRYPT_SALT_BYTES).toString("hex");
  const hash = scryptSync(password, salt, SCRYPT_KEYLEN).toString("hex");
  return `scrypt$${salt}$${hash}`;
}

/** 用固定時間比較驗證密碼，避免時序側信道。 */
export function verifyPassword(password: string, stored: string | null | undefined): boolean {
  if (!stored) return false;
  const [scheme, salt, hash] = stored.split("$");
  if (scheme !== "scrypt" || !salt || !hash) return false;
  const expected = Buffer.from(hash, "hex");
  const actual = scryptSync(password, salt, expected.length);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

function readBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (typeof header !== "string" || !header.startsWith("Bearer ")) return null;
  const token = header.slice(7).trim();
  return token.length > 0 ? token : null;
}

/** 由 cookie 或 Bearer header 拎出 session token。 */
export function readSessionToken(req: Request): string | null {
  const cookieHeader = req.headers.cookie;
  if (typeof cookieHeader === "string" && cookieHeader.length > 0) {
    const parsed = parseCookieHeader(cookieHeader);
    const fromCookie = parsed[SESSION_COOKIE_NAME];
    if (typeof fromCookie === "string" && fromCookie.length > 0) return fromCookie;
  }
  return readBearerToken(req);
}

/** 建立 session，回傳 token 同到期時間。 */
export async function startSession(
  userId: number,
): Promise<{ token: string; expiresAt: Date }> {
  const token = randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
  await db.createSession(userId, token, expiresAt);
  // 順手清走過期 session，唔使靠額外排程。
  await db.deleteExpiredSessions();
  return { token, expiresAt };
}

/** 由請求解析出登入咗嘅射手；未登入或 token 失效 = null。 */
export async function resolveUser(req: Request): Promise<User | null> {
  const token = readSessionToken(req);
  if (!token) return null;
  const user = await db.getUserBySessionToken(token);
  return user ?? null;
}

export { SESSION_TTL_MS };
