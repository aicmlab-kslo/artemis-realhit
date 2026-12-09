import { tr } from "@/lib/i18n";
import { cn } from "@/lib/utils";

/**
 * 品牌圖標：使用者提供的 logo，已加上淺色底盤及內距（logo-icon.png）。
 * 圖案原本貼住圖檔邊界，直接放上深色頁面會與背景黏在一起。
 */
const LOGO_SRC = `${import.meta.env.BASE_URL ?? "/"}logo-icon.png`;

export function LogoMark({ className }: { className?: string }) {
  return (
    <img
      src={LOGO_SRC}
      alt=""
      aria-hidden="true"
      className={cn(
        "h-10 w-10 shrink-0 rounded-full object-contain ring-1 ring-foreground/15",
        className,
      )}
    />
  );
}

/** 純量度的靶心圖形，留作裝飾用途（品牌位置改用 LogoMark）。 */
export function TargetMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 48 48"
      aria-hidden="true"
      className={cn("h-9 w-9 shrink-0", className)}
    >
      <circle cx="21" cy="21" r="18" fill="none" stroke="oklch(0.8 0.14 84 / 0.9)" strokeWidth="2" />
      <circle cx="21" cy="21" r="12.5" fill="none" stroke="oklch(0.8 0.14 84 / 0.55)" strokeWidth="1.5" />
      <circle cx="21" cy="21" r="7" fill="none" stroke="oklch(0.8 0.14 84 / 0.35)" strokeWidth="1.5" />
      <circle cx="21" cy="21" r="3" fill="oklch(0.8 0.14 84)" />
      <path
        d="M44 44 L27.5 27.5"
        stroke="oklch(0.955 0.008 95 / 0.85)"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <path
        d="M40.5 40.5 L36 45 M36 36 L45 45"
        stroke="oklch(0.68 0.17 28 / 0.8)"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function Wordmark({ compact = false }: { compact?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <LogoMark />
      <span className="leading-none">
        <span className="block text-[15px] font-bold tracking-tight text-foreground">
          Artemis<span className="text-target-gold">:</span> RealHit
        </span>
        {!compact && (
          <span className="mt-1 block whitespace-nowrap text-[10px] tracking-[0.14em] text-muted-foreground">
            {tr("有效練習記錄")}
          </span>
        )}
      </span>
    </span>
  );
}
