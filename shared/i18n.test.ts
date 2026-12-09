import { describe, expect, it } from "vitest";
import { dictionary, setLang, tr } from "./i18n";

describe("i18n", () => {
  it("預設回傳繁體中文原文", () => {
    setLang("zh");
    expect(tr("今日")).toBe("今日");
    expect(tr("第 {index} 支箭", { index: 3 })).toBe("第 3 支箭");
  });

  it("英文會查對照表，並支援插值", () => {
    setLang("en");
    expect(tr("今日")).toBe("Today");
    expect(tr("近 {days} 日總箭數", { days: 30 })).toBe("Total arrows (last 30 days)");
    expect(tr("第 {index} 支箭", { index: 3 })).toBe("Arrow 3");
    setLang("zh");
  });

  it("冇翻譯就回落中文，唔會出現空白", () => {
    setLang("en");
    expect(tr("這句刻意沒有翻譯")).toBe("這句刻意沒有翻譯");
    setLang("zh");
  });

  it("對照表完整（冇空值、key 同值都非空）", () => {
    const table = dictionary();
    const keys = Object.keys(table);
    expect(keys.length).toBeGreaterThan(180);
    for (const key of keys) {
      expect(key.trim().length).toBeGreaterThan(0);
      expect(table[key].trim().length).toBeGreaterThan(0);
    }
  });

  it("英文對照唔會殘留未翻譯的佔位符", () => {
    const table = dictionary();
    for (const [key, value] of Object.entries(table)) {
      const placeholders = key.match(/\{(\w+)\}/g) ?? [];
      for (const placeholder of placeholders) {
        expect(value, `${key} -> ${value}`).toContain(placeholder);
      }
    }
  });
});
