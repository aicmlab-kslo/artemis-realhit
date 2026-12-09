import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { tr } from "@/lib/i18n";
import { formatAngle } from "@shared/date";
import type { ShotRecord } from "@shared/domain";

type JointStat = {
  jointName: string;
  count: number;
  average: number;
  latest: number;
  minAngle: number;
  maxAngle: number;
};

/**
 * 「有效練習箭的角度」：只統計今日**有效練習**嘅箭，
 * 每個關節顯示平均角度同最近一支嘅讀數，令射手睇得到「達標嘅時候，角度係點」。
 */
export function EffectiveAnglesCard({ shots }: { shots: ShotRecord[] }) {
  const effective = shots.filter(shot => shot.isSuccess);
  const stats = new Map<string, JointStat>();

  for (const shot of effective) {
    for (const angle of shot.angles) {
      const current = stats.get(angle.jointName);
      if (current) {
        current.count += 1;
        current.average += (angle.angle - current.average) / current.count;
        current.latest = angle.angle;
        current.minAngle = angle.minAngle;
        current.maxAngle = angle.maxAngle;
      } else {
        stats.set(angle.jointName, {
          jointName: angle.jointName,
          count: 1,
          average: angle.angle,
          latest: angle.angle,
          minAngle: angle.minAngle,
          maxAngle: angle.maxAngle,
        });
      }
    }
  }

  const rows = [...stats.values()];

  return (
    <Card className="border-border/70 bg-card/60">
      <CardHeader className="pb-3">
        <CardTitle className="text-base">{tr("有效練習箭的角度")}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {rows.length === 0 ? (
          <p className="text-sm leading-relaxed text-muted-foreground">
            {tr("今日暫時未有有效練習的箭，所以未有點樣達標的角度可以參考。")}
          </p>
        ) : (
          <ul className="space-y-2.5">
            {rows.map(row => (
              <li key={row.jointName} className="rounded-xl border border-border/60 bg-background/40 px-3 py-2.5">
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                  <span className="text-sm font-medium text-foreground">{row.jointName}</span>
                  <span className="numeral text-xs text-muted-foreground">
                    {tr("有效 {count} 支 · 平均 {avg}°", {
                      count: row.count,
                      avg: formatAngle(row.average),
                    })}
                  </span>
                </div>
                <div className="numeral mt-1 text-xs text-muted-foreground">
                  {tr("最近一支 {latest}°｜設定範圍 {min}–{max}°", {
                    latest: formatAngle(row.latest),
                    min: formatAngle(row.minAngle),
                    max: formatAngle(row.maxAngle),
                  })}
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
