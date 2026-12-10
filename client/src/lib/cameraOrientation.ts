/**
 * 鏡頭方向校正。
 *
 * 手機的相機感光元件固定在機身上；直向使用時，瀏覽器多數會把畫面轉正，
 * 但部分裝置（或開鏡頭後才轉向）會回傳橫向的 1920×1080 串流。
 * 這時畫面在直向螢幕上會變成一條橫向長條，甚至打側。
 *
 * 以「串流方向是否與視窗方向一致」判斷需要旋轉多少度：
 * 橫向串流配直向視窗 → 順時針 270°；直向串流配橫向視窗 → 90°。
 * 其餘情況不旋轉。桌面鏡頭不會觸發（由呼叫方限制在觸控裝置）。
 *
 * 本程式固定用前置鏡頭（facingMode: "user"）。前置感光元件在直向機身上
 * 多數是倒轉安裝，原始橫向畫面的「上方」指向畫面右邊；順時針 90° 會
 * 變成上下左右反轉（180° 錯位），順時針 270° 才轉得正。
 *
 * 本程式固定用前置鏡頭（facingMode: "user"）。前置感光元件在直向機身上
 * 多數是倒轉安裝，原始橫向畫面的「上方」指向畫面右邊；要把它轉正，
 * 順時針 90° 會變成上下左右反轉（180° 錯位），順時針 270° 才正確。
 */

export type CameraRotation = 0 | 90 | 180 | 270;

export function cameraRotation(
  frameWidth: number,
  frameHeight: number,
  viewWidth: number,
  viewHeight: number
): CameraRotation {
  if (!frameWidth || !frameHeight || !viewWidth || !viewHeight) return 0;
  const framePortrait = frameHeight > frameWidth;
  const viewPortrait = viewHeight >= viewWidth;
  if (framePortrait === viewPortrait) return 0;
  return framePortrait ? 90 : 270;
}

/** 旋轉 90°／270° 時，包住畫面的盒子要交換長闊。 */
export function rotatedBox(
  width: number,
  height: number,
  rotation: CameraRotation
): { width: number; height: number } {
  return rotation === 90 || rotation === 270
    ? { width: height, height: width }
    : { width, height };
}

/** 只在觸控裝置自動校正；桌面視窗變窄不應把網路攝影機轉向。 */
export function shouldAutoRotate(): boolean {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  // iOS／iPadOS 的鏡頭畫面已由系統按機身方向轉正（即使回傳的是橫向緩衝，
  // 畫面內容亦是正的）；再按長闊判斷旋轉反而會把畫面打側。
  if (isIOS()) return false;
  // 平板接上鍵盤或觸控板時，主要指向裝置可能變成 fine；用 any-pointer 才可靠。
  return (
    window.matchMedia("(any-pointer: coarse)").matches ||
    (typeof navigator !== "undefined" && navigator.maxTouchPoints > 0)
  );
}

/** 判斷是否 iOS／iPadOS（iPadOS 13 起桌面模式會自稱 Macintosh）。 */
export function isIOS(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent;
  if (/iPad|iPhone|iPod/.test(ua)) return true;
  return /Macintosh/.test(ua) && navigator.maxTouchPoints > 1;
}
