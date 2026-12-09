import { AppShell } from "@/components/archery/AppShell";
import { Button } from "@/components/ui/button";
import { tr } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { ArrowRight, Camera, Focus, Instagram, Mail, Rewind, Scan, Smartphone, Target } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "wouter";

const IMAGE_BASE = `${import.meta.env.BASE_URL ?? "/"}about/`;

const SECTION_LINKS = [
  { href: "#product", key: "產品" },
  { href: "#developer", key: "開發者" },
  { href: "#organisation", key: "學會" },
] as const;

const FEATURES: { icon: LucideIcon; title: string; body: string }[] = [
  {
    icon: Rewind,
    title: "即時鏡頭回看",
    body: "射完即看，延遲秒數可調，不必走過去按錄影。",
  },
  {
    icon: Scan,
    title: "關節角度判定",
    body: "16 個可選關節角度，自訂可接受範圍；全部在範圍內才算有效。",
  },
  {
    icon: Target,
    title: "有效箭數記錄",
    body: "每日與每月自動累計，歷史可逐支查看角度。",
  },
];

const SETUP: { icon: LucideIcon; title: string; body: string }[] = [
  {
    icon: Smartphone,
    title: "手機或平板",
    body: "用瀏覽器開啟，毋須安裝或註冊。",
  },
  {
    icon: Camera,
    title: "腳架",
    body: "放在側面並與你成一直線，拍到上半身與拉弦手。",
  },
  {
    icon: Focus,
    title: "避免背面干擾",
    body: "背景保持簡單，讓關節位置容易辨認。",
  },
];

const ROLES = ["AI Coding Makers LAB 主席", "學校射箭隊隊長", "香港青少年射箭集訓隊成員"];

function Eyebrow({ index, children }: { index: string; children: string }) {
  return (
    <p className="flex items-center gap-3 text-[11px] font-medium uppercase tracking-[0.28em] text-target-gold">
      <span className="numeral">{index}</span>
      <span className="h-px w-6 bg-target-gold/40" aria-hidden="true" />
      {children}
    </p>
  );
}

function SectionTitle({ children }: { children: string }) {
  return (
    <h2 className="mt-3 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
      {children}
    </h2>
  );
}

function FeatureCard({ icon: Icon, title, body }: { icon: LucideIcon; title: string; body: string }) {
  return (
    <div className="rounded-2xl border border-border/60 bg-card/50 p-5">
      <Icon className="h-5 w-5 text-target-gold" aria-hidden="true" />
      <h3 className="mt-4 text-base font-semibold text-foreground">{tr(title)}</h3>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{tr(body)}</p>
    </div>
  );
}

export default function About() {
  const [active, setActive] = useState("product");

  // 逐段對齊：滾到下一段時停在該段頂部，而不是把幾段擠在一起。
  useEffect(() => {
    const root = document.documentElement;
    root.classList.add("about-snap");
    return () => root.classList.remove("about-snap");
  }, []);

  // 分節導覽跟著目前段落亮起。
  useEffect(() => {
    const sections = ["product", "developer", "organisation"]
      .map(id => document.getElementById(id))
      .filter((el): el is HTMLElement => el !== null);
    if (sections.length === 0 || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      entries => {
        for (const entry of entries) {
          if (entry.isIntersecting) setActive(entry.target.id);
        }
      },
      { rootMargin: "-40% 0px -55% 0px" },
    );
    sections.forEach(section => observer.observe(section));
    return () => observer.disconnect();
  }, []);

  return (
    <AppShell>
      <article>
        <section className="about-section target-paper relative flex min-h-[calc(100dvh-8.5rem)] flex-col justify-center overflow-hidden rounded-3xl border border-border/60 bg-card/40 px-5 py-10 sm:min-h-[calc(100dvh-5rem)] sm:px-10 sm:py-14">
          <div
            className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full border border-target-gold/20"
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full border border-target-gold/15"
            aria-hidden="true"
          />
          <div className="grid items-center gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,420px)]">
            <div>
              <p className="text-[11px] font-medium uppercase tracking-[0.32em] text-target-gold">
                Artemis: RealHit
              </p>
              <h1 className="hero-display mt-4 text-[clamp(2.4rem,8vw,5.2rem)] text-foreground">
                Make every
                <br />
                arrow count
              </h1>
              <p className="mt-5 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
                {tr("令每一支箭，都算數。令每一位運動員的努力，都不白費。")}
              </p>
              <div className="mt-7 flex flex-wrap items-center gap-3">
                <Button asChild size="lg">
                  <Link href="/">
                    {tr("開始練習")}
                    <ArrowRight className="ml-2 h-4 w-4" aria-hidden="true" />
                  </Link>
                </Button>
                <Button asChild size="lg" variant="outline">
                  <a href="#product">{tr("查看功能")}</a>
                </Button>
              </div>
            </div>

            <figure className="hidden overflow-hidden rounded-2xl border border-border/70 bg-background/40 lg:block">
              <img
                src={`${IMAGE_BASE}product-demo.jpg`}
                alt={tr("校內展示：以即時回看講解每一支箭的動作。")}
                className="aspect-[4/3] w-full object-cover"
              />
              <figcaption className="px-4 py-3 text-xs text-muted-foreground">
                {tr("校內展示：以即時回看講解每一支箭的動作。")}
              </figcaption>
            </figure>
          </div>
        </section>

        <nav
          aria-label={tr("頁面章節")}
          className="mt-4 flex w-fit max-w-full gap-1 overflow-x-auto rounded-full border border-border/60 bg-card/40 p-1 sm:sticky sm:top-16 sm:z-10 sm:mt-6 sm:backdrop-blur"
        >
          {SECTION_LINKS.map(item => (
            <a
              key={item.href}
              href={item.href}
              aria-current={active === item.href.slice(1) ? "true" : undefined}
              className={cn(
                "whitespace-nowrap rounded-full px-4 py-2 text-sm font-medium transition-colors",
                active === item.href.slice(1)
                  ? "bg-background/70 text-foreground"
                  : "text-muted-foreground hover:bg-background/60 hover:text-foreground",
              )}
            >
              {tr(item.key)}
            </a>
          ))}
        </nav>

        <section
          id="product"
          className="about-section flex min-h-[calc(100dvh-8.5rem)] flex-col justify-center py-12 sm:min-h-[calc(100dvh-5rem)] sm:py-16"
        >
          <Eyebrow index="01">{tr("產品")}</Eyebrow>
          <SectionTitle>{tr("射完一支箭，三個答案。")}</SectionTitle>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
            {tr("由開鏡頭到記錄，全程免手動；影像只在你的裝置上處理。")}
          </p>

          <div className="mt-6 grid gap-3 sm:grid-cols-3">
            {FEATURES.map(feature => (
              <FeatureCard key={feature.title} {...feature} />
            ))}
          </div>

          <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
            <div className="flex flex-col rounded-2xl border border-border/60 bg-background/30 p-5">
              <h3 className="text-sm font-semibold tracking-wide text-foreground">{tr("開始前")}</h3>
              <ol className="mt-4 grid gap-4 sm:grid-cols-3">
                {SETUP.map((step, index) => (
                  <li key={step.title} className="flex gap-3">
                    <span className="numeral mt-0.5 text-xs text-target-gold">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <div>
                      <p className="text-sm font-medium text-foreground">{tr(step.title)}</p>
                      <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{tr(step.body)}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>

            <figure className="hidden overflow-hidden rounded-2xl border border-border/60 sm:block">
              <img
                src={`${IMAGE_BASE}range-setup.jpg`}
                alt={tr("靶場實景：平板架在腳架上，即時回看每一箭。")}
                loading="lazy"
                className="aspect-[16/9] w-full object-cover lg:aspect-auto lg:h-full"
              />
            </figure>
          </div>
        </section>

        <section
          id="developer"
          className="about-section flex min-h-[calc(100dvh-8.5rem)] flex-col justify-center py-12 sm:min-h-[calc(100dvh-5rem)] sm:py-16"
        >
          <Eyebrow index="02">{tr("開發者")}</Eyebrow>
          <SectionTitle>{tr("由射箭隊走到編程。")}</SectionTitle>

          <div className="mt-6 grid gap-6 sm:grid-cols-[minmax(0,240px)_minmax(0,1fr)] sm:gap-8">
            <figure className="overflow-hidden rounded-2xl border border-border/60 bg-card/40">
              <img
                src={`${IMAGE_BASE}developer-cherry.jpg`}
                alt={tr("王芊茹 Cherry Wang")}
                loading="lazy"
                className="aspect-[3/4] w-full object-cover object-center"
              />
            </figure>

            <div className="min-w-0">
              <h3 className="text-xl font-semibold text-foreground">{tr("王芊茹 Cherry Wang")}</h3>
              <ul className="mt-3 flex flex-wrap gap-2">
                {ROLES.map(role => (
                  <li
                    key={role}
                    className="rounded-full border border-border/70 bg-card/50 px-3 py-1 text-xs text-muted-foreground"
                  >
                    {tr(role)}
                  </li>
                ))}
              </ul>

              <blockquote className="mt-5 border-l-2 border-target-gold/60 pl-4 text-base leading-relaxed text-foreground">
                {tr("射箭的實際動作與體感並不一致。以為練習多就夠，後來發現箭數多，不等於練對了動作。")}
              </blockquote>

              <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
                {tr("由構思、設計到實作由我完成。即時回看沿用前屆幹事留下的雛形，再按實際練習需要重做與擴充。")}
              </p>

              <a
                href="https://www.instagram.com/kslo_aicmlab/"
                target="_blank"
                rel="noreferrer noopener"
                className="mt-5 inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
              >
                <Instagram className="h-4 w-4" aria-hidden="true" />
                Instagram · KSLO_AICMLAB
              </a>
            </div>
          </div>
        </section>

        <section
          id="organisation"
          className="about-section flex min-h-[calc(100dvh-8.5rem)] flex-col justify-center py-12 sm:min-h-[calc(100dvh-5rem)] sm:py-16"
        >
          <Eyebrow index="03">{tr("學會")}</Eyebrow>
          <SectionTitle>AI Coding Makers LAB</SectionTitle>

          <div className="mt-6 grid gap-4 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
            <figure className="overflow-hidden rounded-2xl border border-border/60 bg-card/40">
              <img
                src={`${IMAGE_BASE}society-group.jpg`}
                alt={tr("AI 編程創科學會成員合照。")}
                loading="lazy"
                className="aspect-[4/3] w-full object-cover object-center"
              />
            </figure>

            <div className="flex flex-col rounded-2xl border border-border/60 bg-card/40 p-5 sm:p-6">
              <h3 className="text-lg font-semibold text-foreground">{tr("AI 編程創科學會")}</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                {tr("HKMA K S Lo College 香港管理專業協會羅桂祥中學")}
              </p>
              <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
                {tr("以生成式 AI 為協同工具，降低編程的技術門檻，引導學生由科技的用家變成創造者。")}
              </p>

              <dl className="mt-auto space-y-3 pt-5 text-sm">
                <div>
                  <dt className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
                    {tr("成立")}
                  </dt>
                  <dd className="numeral mt-1 text-foreground">2026</dd>
                </div>
                <div>
                  <dt className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
                    {tr("項目")}
                  </dt>
                  <dd className="mt-1 text-foreground">Artemis: RealHit</dd>
                </div>
                <div>
                  <dt className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
                    {tr("聯絡")}
                  </dt>
                  <dd className="mt-1 space-y-1">
                    <a
                      href="mailto:aicmlab@apps.hkmakslo.edu.hk"
                      className="flex items-center gap-2 break-all text-muted-foreground transition-colors hover:text-foreground"
                    >
                      <Mail className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      aicmlab@apps.hkmakslo.edu.hk
                    </a>
                    <a
                      href="https://www.instagram.com/kslo_aicmlab/"
                      target="_blank"
                      rel="noreferrer noopener"
                      className="flex items-center gap-2 text-muted-foreground transition-colors hover:text-foreground"
                    >
                      <Instagram className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      KSLO_AICMLAB
                    </a>
                  </dd>
                </div>
              </dl>
            </div>
          </div>

          <div className="mt-8 flex flex-col items-start justify-between gap-4 rounded-2xl border border-target-gold/30 bg-target-gold/5 p-6 sm:flex-row sm:items-center">
            <div>
              <p className="text-lg font-semibold text-foreground">{tr("準備好，就射第一箭。")}</p>
              <p className="mt-1 text-sm text-muted-foreground">
                {tr("開鏡頭、選角度、填範圍，其餘交給畫面。")}
              </p>
            </div>
            <Button asChild size="lg">
              <Link href="/">{tr("開始練習")}</Link>
            </Button>
          </div>
        </section>
      </article>
    </AppShell>
  );
}
