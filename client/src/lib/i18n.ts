import { getLang, isLang, setLang, subscribeLang, tr, type Lang } from "@shared/i18n";
import { useCallback, useSyncExternalStore } from "react";

const LANG_KEY = "archery.lang";

/** 讀返上次揀嘅語言（預設繁體中文）。 */
export function readStoredLang(): Lang {
  try {
    const stored = localStorage.getItem(LANG_KEY);
    return isLang(stored) ? stored : "zh";
  } catch {
    return "zh";
  }
}

export { tr, getLang, setLang };

/** 介面語言狀態：切換時全個介面即時重繪，並記住選擇。 */
export function useI18n() {
  const lang = useSyncExternalStore(subscribeLang, getLang, getLang);

  const change = useCallback((next: Lang) => {
    setLang(next);
    try {
      localStorage.setItem(LANG_KEY, next);
    } catch {
      // 私密模式之類：今次照切，只係唔記得住。
    }
  }, []);

  return { lang, setLang: change, tr };
}
