import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { LANG_LABELS, LANGS } from "@shared/i18n";
import { Languages } from "lucide-react";

/** 繁／簡／英介面切換（登入前後都放得）。 */
const SHORT: Record<string, string> = { zh: "繁", "zh-Hans": "简", en: "EN" };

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
      <Languages className="ml-1.5 mr-0.5 hidden h-3.5 w-3.5 text-muted-foreground sm:block" aria-hidden />
      {LANGS.map(item => (
        <button
          key={item}
          type="button"
          onClick={() => setLang(item)}
          aria-pressed={lang === item}
          aria-label={LANG_LABELS[item]}
          title={LANG_LABELS[item]}
          className={cn(
            "min-w-7 rounded-full px-1.5 py-0.5 text-xs font-medium transition-colors",
            lang === item
              ? "bg-primary text-primary-foreground"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          {SHORT[item]}
        </button>
      ))}
    </div>
  );
}
