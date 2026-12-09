import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import About from "../client/src/pages/About";
import { setLang } from "./i18n";
import { TRADITIONAL_CHARS } from "./simplified";

vi.mock("@/components/archery/AppShell", () => ({
  AppShell: ({ children }: { children: ReactNode }) => children,
}));

vi.mock("wouter", () => ({
  Link: ({ href, children }: { href: string; children: ReactNode }) =>
    createElement("a", { href }, children),
}));

function render() {
  return renderToStaticMarkup(createElement(About));
}

afterEach(() => {
  setLang("zh");
});

describe("about page", () => {
  it("presents the product, developer and society in Traditional Chinese", () => {
    const markup = render();
    expect(markup).toContain("Make every");
    expect(markup).toContain("令每一支箭，都算數。令每一位運動員的努力，都不白費。");
    expect(markup).toContain("即時鏡頭回看");
    expect(markup).toContain("關節角度判定");
    expect(markup).toContain("有效箭數記錄");
    expect(markup).toContain("王芊茹 Cherry Wang");
    expect(markup).toContain("AI 編程創科學會");
    expect(markup).toContain("aicmlab@apps.hkmakslo.edu.hk");
  });

  it("links the calls to action back to practice", () => {
    const markup = render();
    expect(markup).toContain('href="/"');
    expect(markup).toContain('href="#product"');
    expect(markup).toContain('href="#developer"');
    expect(markup).toContain('href="#organisation"');
    expect(markup).toContain("https://www.instagram.com/kslo_aicmlab/");
  });

  it("serves the whole page in English", () => {
    setLang("en");
    const markup = render();
    expect(markup).toContain("Start practising");
    expect(markup).toContain("Instant replay");
    expect(markup).toContain("Joint-angle check");
    expect(markup).toContain("Effective-arrow log");
    expect(markup).toContain("Cherry Wang");
    expect(markup).toContain("AI Coding Makers Lab");
    expect(markup).not.toContain("關節角度判定");
  });

  it("leaves no Traditional characters when simplified", () => {
    setLang("zh-Hans");
    const markup = render();
    expect(markup).toContain("令每一支箭，都算数");
    expect(markup).toContain("即时摄像头回看");
    expect(markup).toContain("三脚架");
    expect(markup).toContain("射箭队");
    const leftovers = TRADITIONAL_CHARS.filter(char => markup.includes(char));
    expect(leftovers).toEqual([]);
  });
});
