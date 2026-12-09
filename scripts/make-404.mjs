/**
 * GitHub Pages 唔支援單頁應用嘅路徑重寫：
 * 直接開 /history 之類會 404。將 index.html 複製一份做 404.html，
 * 咁任何路徑都會載入同一個 app，由前端路由接手。
 */
import { copyFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";

const out = resolve(process.cwd(), "dist/public");
const index = resolve(out, "index.html");

if (!existsSync(index)) {
  console.error("[make-404] 找不到 dist/public/index.html，請先執行 vite build。");
  process.exit(1);
}

copyFileSync(index, resolve(out, "404.html"));
console.log("[make-404] 已建立 dist/public/404.html");
