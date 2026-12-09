import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { LANGS } from "@shared/i18n";
import { Languages } from "lucide-react";

/** 中／英介面切換（登入前後都放得）。 */
export function LangSwitch({ className }: { className?: string }) {
  const { lang, setLang, tr } = useI18n();

  return (
    <div
      className={cn(
        "flex items-center gap-0.5 rounded-full border border-border/70 bg-card/50 p-0.5",
        className,
      )}
      role="group"
      aria-label={tr("介面語言")}
    >
      <Languages className="ml-1.5 mr-0.5 h-3.5 w-3.5 text-muted-foreground" aria-hidden />
      {LANGS.map(item => (
        <button
          key={item}
          type="button"
          onClick={() => setLang(item)}
          aria-pressed={lang === item}
          className={cn(
            "rounded-full px-2 py-0.5 text-xs font-medium transition-colors",
            lang === item
              ? "bg-primary text-primary-foreground"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          {item === "zh" ? "中" : "EN"}
        </button>
      ))}
    </div>
  );
}
