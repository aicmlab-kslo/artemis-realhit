import { formatDateLabel, formatDateShort } from "@shared/date";
import { tr } from "@/lib/i18n";
import type { DayTotals } from "@shared/domain";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

type ChartRow = {
  date: string;
  label: string;
  success: number;
  fail: number;
  total: number;
};

type TooltipProps = {
  active?: boolean;
  payload?: { payload?: ChartRow }[];
};

function DayTooltip({ active, payload }: TooltipProps) {
  const day = payload?.[0]?.payload;
  if (!active || !day) return null;

  return (
    <div className="rounded-lg border border-border/70 bg-popover px-3 py-2 text-xs shadow-xl">
      <div className="font-medium text-foreground">{formatDateLabel(day.date)}</div>
      <div className="mt-1 text-muted-foreground">
        {tr("有效練習 {success} 支 · fail {fail} 支", { success: day.success, fail: day.fail })}
      </div>
      <div className="text-muted-foreground">{tr("共 {total} 支", { total: day.total })}</div>
    </div>
  );
}

export function DayBars({ days }: { days: DayTotals[] }) {
  const data: ChartRow[] = days.map(day => ({
    date: day.date,
    label: formatDateShort(day.date),
    success: day.success,
    fail: day.fail,
    total: day.total,
  }));

  return (
    <div className="h-60 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -22 }}>
          <CartesianGrid vertical={false} stroke="oklch(0.955 0.008 95 / 0.08)" />
          <XAxis
            dataKey="label"
            tickLine={false}
            axisLine={false}
            interval="preserveStartEnd"
            minTickGap={8}
            tick={{ fill: "oklch(0.71 0.013 100)", fontSize: 11 }}
          />
          <YAxis
            allowDecimals={false}
            tickLine={false}
            axisLine={false}
            width={40}
            tick={{ fill: "oklch(0.71 0.013 100)", fontSize: 11 }}
          />
          <Tooltip
            content={<DayTooltip />}
            cursor={{ fill: "oklch(0.955 0.008 95 / 0.05)" }}
          />
          <Bar dataKey="success" stackId="shots" fill="oklch(0.8 0.14 84)" maxBarSize={26} />
          <Bar
            dataKey="fail"
            stackId="shots"
            fill="oklch(0.68 0.17 28)"
            maxBarSize={26}
            radius={[3, 3, 0, 0]}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
