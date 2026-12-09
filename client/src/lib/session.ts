/**
 * 本應用自己嘅 session token 存放處。
 *
 * 伺服器同時接受 cookie 同 `Authorization: Bearer`。Preview 係嵌入式
 * iframe，第三方 cookie 有可能被封鎖，所以登入成功後會將 token 鏡像到
 * localStorage，經 Bearer header 送出，令登入狀態照樣維持。
 */

const STORAGE_KEY = "archery.session.token";

export function storeSessionToken(token: string): void {
  try {
    localStorage.setItem(STORAGE_KEY, token);
  } catch {
    // localStorage 唔可用（例如私密模式）就靠 cookie。
  }
}

export function readStoredSessionToken(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

export function clearStoredSessionToken(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // 忽略
  }
}
