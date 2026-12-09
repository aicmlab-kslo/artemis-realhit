import { useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

type Props = {
  title: string;
  hint?: ReactNode;
  defaultOpen?: boolean;
  className?: string;
  children: ReactNode;
};

/** 可收合區塊：所有裝置預設關閉，不讀取歷史展開狀態。 */
export function Disclosure({ title, hint, defaultOpen = false, className, children }: Props) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div className={cn("overflow-hidden rounded-2xl border border-border/60 bg-card/60", className)}>
      <button
        type="button"
        onClick={() => setOpen(value => !value)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-3 px-3.5 py-3 text-left"
      >
        <span className="text-sm font-medium text-foreground">{title}</span>
        <span className="flex items-center gap-2 text-xs text-muted-foreground">
          {hint}
          <ChevronDown
            className={cn("h-4 w-4 shrink-0 transition-transform duration-200", open && "rotate-180")}
          />
        </span>
      </button>
      {open && <div className="space-y-3 border-t border-border/50 px-3.5 py-3">{children}</div>}
    </div>
  );
}
