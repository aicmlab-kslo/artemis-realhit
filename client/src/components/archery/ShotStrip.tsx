import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { tr } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { formatAngle } from "@shared/date";
import type { ShotRecord } from "@shared/domain";

/** 香港時區嘅時間，例如 14:03:27。 */
export function shotTimeLabel(iso: string): string {
  return new Date(iso).toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    timeZone: "Asia/Hong_Kong",
  });
}

function shotSummary(shot: ShotRecord): string {
  const parts = shot.angles.map(
    angle =>
      `${angle.jointName} ${formatAngle(angle.angle)}°（${formatAngle(angle.minAngle)}–${formatAngle(angle.maxAngle)}°）${angle.inRange ? "✓" : "✗"}`,
  );
  const how = shot.source === "auto" ? tr("鏡頭自動偵測") : tr("手動輸入");
  return `${shot.isSuccess ? tr("有效練習") : "fail"} · ${how} · ${parts.join(" · ")}`;
}

/** 箭孔詳情：時間、來源、每個關節嘅角度與判定。 */
export function ShotAngleDetails({ shot }: { shot: ShotRecord }) {
  return (
    <>
      <p className="font-medium text-foreground">
        {shot.isSuccess ? `${tr("有效練習")} ✓` : `fail ✗`}
        <span className="numeral ml-2 text-xs font-normal text-muted-foreground">
          {shotTimeLabel(shot.shotAt)}
        </span>
      </p>
      <p className="mt-0.5 text-xs text-muted-foreground">
        {shot.source === "auto" ? tr("鏡頭自動偵測") : tr("手動輸入")}
        {shot.source === "auto" && ` · ${tr("角度取自放箭前最後一個滿弓畫面")}`}
      </p>
      <ul className="mt-1.5 space-y-0.5 text-xs leading-relaxed">
        {shot.angles.map(angle => (
          <li key={angle.jointName} className={angle.inRange ? "text-foreground" : "text-fail"}>
            {angle.jointName} {formatAngle(angle.angle)}°（{formatAngle(angle.minAngle)}–
            {formatAngle(angle.maxAngle)}°）{angle.inRange ? "✓" : `✗ ${tr("超出範圍")}`}
          </li>
        ))}
      </ul>
    </>
  );
}

/**
 * 一粒「箭孔」：命中 = 金色實心；fail = 空心加交叉。
 * 用 Popover 而唔用 Tooltip：觸控裝置（手機、iPad）撳一下就會彈出角度，桌面點按同樣有效。
 */
function ArrowHole({ index, shot }: { index: number; shot: ShotRecord }) {
  const label = tr("第 {index} 支箭", { index: index + 1 });

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={`${label}：${shotSummary(shot)}`}
          title={`${label} · ${shotSummary(shot)}`}
          className={cn(
            "relative block h-5 w-5 cursor-pointer rounded-full border transition-transform duration-200 hover:scale-125 focus-visible:scale-125 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 active:scale-110",
            shot.isSuccess
              ? "border-target-gold/80 bg-target-gold"
              : "border-fail/50 bg-transparent",
          )}
          style={
            shot.isSuccess
              ? { boxShadow: "0 0 10px -2px oklch(0.8 0.14 84 / 0.85)" }
              : undefined
          }
        >
          {!shot.isSuccess && (
            <>
              <span className="absolute left-1/2 top-1/2 h-[1.5px] w-2.5 -translate-x-1/2 -translate-y-1/2 rotate-45 rounded-full bg-fail" />
              <span className="absolute left-1/2 top-1/2 h-[1.5px] w-2.5 -translate-x-1/2 -translate-y-1/2 -rotate-45 rounded-full bg-fail" />
            </>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent align="center" side="top" className="max-w-xs p-3 text-sm">
        <p className="mb-1 text-xs font-medium text-muted-foreground">
          {tr("第 {index} 支箭", { index: index + 1 })}
        </p>
        <ShotAngleDetails shot={shot} />
      </PopoverContent>
    </Popover>
  );
}

export function ShotStrip({ shots }: { shots: ShotRecord[] }) {
  if (shots.length === 0) {
    return (
      <p className="text-sm leading-relaxed text-muted-foreground">
        {tr("今日尚未記錄任何箭。開啟鏡頭後便會自動計數。")}
      </p>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-1.5" role="list" aria-label={tr("今日每支箭")}>
        {shots.map((shot, index) => (
          <span role="listitem" key={shot.id} className="contents">
            <ArrowHole index={index} shot={shot} />
          </span>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span className="block h-3 w-3 rounded-full bg-target-gold" />
          {tr("有效練習")}
        </span>
        <span className="flex items-center gap-1.5">
          <span className="relative block h-3 w-3 rounded-full border border-fail/50">
            <span className="absolute left-1/2 top-1/2 h-[1.5px] w-2 -translate-x-1/2 -translate-y-1/2 rotate-45 bg-fail" />
            <span className="absolute left-1/2 top-1/2 h-[1.5px] w-2 -translate-x-1/2 -translate-y-1/2 -rotate-45 bg-fail" />
          </span>
          fail
        </span>
        <span>{tr("點按箭孔即可查看該支箭的角度。")}</span>
      </div>
    </div>
  );
}
