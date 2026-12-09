import { Button } from "@/components/ui/button";
import { useStoreSnapshot } from "@/lib/localClient";
import { cn } from "@/lib/utils";
import { tr, useI18n } from "@/lib/i18n";
import { useEffect } from "react";
import { Camera, History, Settings2, Users } from "lucide-react";
import type { ReactNode } from "react";
import { Link, useLocation } from "wouter";
import { LangSwitch } from "./LangSwitch";
import { Wordmark } from "./Wordmark";

const NAV_ITEMS = [
  { href: "/", key: "今日" },
  { href: "/history", key: "歷史" },
  { href: "/settings", key: "設定" },
];

export function AppShell({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  const { lang } = useI18n();
  const { profiles, activeId } = useStoreSnapshot();
  const activeName = profiles.find(profile => profile.id === activeId)?.name ?? "";

  useEffect(() => {
    document.documentElement.lang = lang === "en" ? "en" : "zh-Hant";
    document.title = lang === "en" ? "Artemis: RealHit · Effective practice log" : "Artemis: RealHit · 有效練習記錄";
  }, [lang]);

  const isActive = (href: string) =>
    href === "/" ? location === "/" : location.startsWith(href);

  return (
    <div className="min-h-screen">
      <header className="app-header sticky top-0 z-20 border-b border-border/60 bg-background/85 backdrop-blur">
        <div className="container flex min-h-16 flex-wrap items-center justify-between gap-x-3 gap-y-2 py-2 sm:h-16 sm:flex-nowrap sm:py-0">
          <Link href="/" aria-label={tr("返回今日")}>
            <Wordmark />
          </Link>

          <nav className="hidden items-center justify-center gap-1 rounded-full border border-border/70 bg-card/50 p-1 sm:flex">
            {NAV_ITEMS.map(item => (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "whitespace-nowrap rounded-full px-3 py-1.5 text-sm font-medium transition-colors sm:px-4",
                  isActive(item.href)
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {tr(item.key)}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <LangSwitch />
            <span className="hidden max-w-[10rem] truncate text-sm text-muted-foreground sm:block">
              {activeName}
            </span>
            <Button asChild variant="ghost" size="sm" className="text-muted-foreground hover:text-foreground">
              <Link href="/settings" aria-label={tr("本機使用者")}>
                <Users className="h-4 w-4 sm:mr-1.5" />
                <span className="hidden sm:inline">{tr("使用者")}</span>
              </Link>
            </Button>
          </div>
        </div>
      </header>

      <main className={cn("container pb-24 pt-4 sm:pb-6 sm:pt-6 lg:pt-8", location === "/" && "training-main")}>
        {children}
      </main>

      <nav className="mobile-nav fixed inset-x-0 bottom-0 z-30 border-t border-border/60 bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur sm:hidden">
        <div className="flex items-stretch">
          {NAV_ITEMS.map(item => (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex flex-1 flex-col items-center gap-1 py-2.5 text-xs font-medium transition-colors",
                isActive(item.href) ? "text-target-gold" : "text-muted-foreground",
              )}
            >
              {item.href === "/" ? (
                <Camera className="h-5 w-5" />
              ) : item.href === "/history" ? (
                <History className="h-5 w-5" />
              ) : (
                <Settings2 className="h-5 w-5" />
              )}
              {tr(item.key)}
            </Link>
          ))}
        </div>
      </nav>

      <footer className="app-footer container pb-10 pt-2 text-xs leading-relaxed text-muted-foreground">
        {tr("角度以度數（°）為單位。一支箭的全部關節角度都落在你設定的 range 內，才當作有效練習。")}
      </footer>
    </div>
  );
}
