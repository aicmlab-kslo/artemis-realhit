import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it } from "vitest";
import { ANGLE_DEFS } from "./angles";
import { appTitle, dictionary, htmlLang, LANGS, LANG_LABELS, setLang, tr } from "./i18n";
import { JointAngleReference } from "../client/src/components/archery/JointAngleReference";
import { toSimplified, TRADITIONAL_CHARS } from "./simplified";

afterEach(() => setLang("zh"));

function traditionalLeft(text: string): string[] {
  return TRADITIONAL_CHARS.filter((char: string) => text.includes(char));
}

describe("Simplified Chinese interface", () => {
  it("offers Traditional, Simplified and English", () => {
    expect(LANGS).toEqual(["zh", "zh-Hans", "en"]);
    expect(LANG_LABELS["zh-Hans"]).toBe("简体中文");
    expect(htmlLang("zh-Hans")).toBe("zh-Hans");
    expect(htmlLang("zh")).toBe("zh-Hant");
    expect(htmlLang("en")).toBe("en");
  });

  it("converts interface wording and keeps placeholders", () => {
    setLang("zh-Hans");
    expect(tr("今日")).toBe("今日");
    expect(tr("設定")).toBe("设置");
    expect(tr("關節角度與可接受範圍")).toBe("关节角度与可接受范围");
    expect(tr("紀錄僅儲存於本機，不會上傳。")).toBe("记录仅保存于本机，不会上传。");
    expect(tr("第 {index} 支箭", { index: 3 })).toBe("第 3 支箭");
    expect(tr("下載影片")).toBe("下载视频");
    expect(tr("鏡頭自動量度")).toBe("摄像头自动测量");
  });

  it("leaves English, numbers and symbols untouched", () => {
    expect(toSimplified("Artemis: RealHit · 有效練習記錄")).toBe("Artemis: RealHit · 有效练习记录");
    expect(toSimplified("0–180° · 44px · {name}")).toBe("0–180° · 44px · {name}");
  });

  it("converts every dictionary key without leftover Traditional characters", () => {
    for (const key of Object.keys(dictionary())) {
      const simplified = toSimplified(key);
      expect(traditionalLeft(simplified), `${key} -> ${simplified}`).toEqual([]);
    }
  });

  it("converts every joint label used in Settings", () => {
    for (const def of ANGLE_DEFS) {
      expect(traditionalLeft(toSimplified(def.label)), def.label).toEqual([]);
      expect(traditionalLeft(toSimplified(def.short)), def.short).toEqual([]);
    }
  });

  it("is stable when applied twice", () => {
    const once = toSimplified("左肩關節（肩線–上臂）");
    expect(toSimplified(once)).toBe(once);
  });

  it("renders the joint guide in Simplified without Traditional text", () => {
    setLang("zh-Hans");
    const markup = renderToStaticMarkup(
      createElement(JointAngleReference, {
        angleId: "left_shoulder_line",
        open: true,
        onOpenChange: () => {},
        onAngleChange: () => {},
      }),
    );
    expect(markup).toContain("关节位置图（16 种角度）");
    expect(markup).toContain("身体左侧");
    expect(traditionalLeft(markup)).toEqual([]);
  });

  it("uses a Simplified page title", () => {
    expect(appTitle("zh-Hans")).toBe("Artemis: RealHit · 有效练习记录");
    expect(appTitle("zh")).toBe("Artemis: RealHit · 有效練習記錄");
    expect(appTitle("en")).toBe("Artemis: RealHit · Effective practice log");
  });
});
