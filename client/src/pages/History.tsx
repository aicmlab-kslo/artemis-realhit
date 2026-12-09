import { AppShell } from "@/components/archery/AppShell";
import { tr } from "@/lib/i18n";
import { AuthGate } from "@/components/archery/AuthGate";
import { DayBars } from "@/components/archery/DayBars";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { trpc } from "@/lib/localClient";
import { cn } from "@/lib/utils";
import { formatDateLabel, formatRate, isValidDateString } from "@shared/date";
import type { DayTotals } from "@shared/domain";
import { AlertTriangle, ChevronRight, Loader2, RefreshCw } from "lucide-react";
import { useState } from "react";
import { Link, useLocation } from "wouter";

const RANGES = [
  { days: 7, label: "7 日" },
  { days: 30, label: "30 日" },
  { days: 90, label: "90 日" },
  { days: 365, label: "一年" },
];

function SummaryTile({
  label,
  value,
  tone,
}: {
  label: string;
  value: string | number;
  tone?: "success" | "fail" | "gold";
}) {
  return (
    <div className="rounded-xl border border-border/60 bg-background/40 px-3 py-3">
      <div
        className={cn(
          "numeral text-3xl font-semibold",
          tone === "success" && "text-success",
          tone === "fail" && "text-fail",
          tone === "gold" && "text-primary",
          !tone && "text-foreground",
        )}
      >
        {value}
      </div>
      <div className="mt-1 text-xs text-muted-foreground">{label}</div>
    </div>
  );
}

function DayRow({ day }: { day: DayTotals }) {
  return (
    <Link
      href={`/history/${day.date}`}
      className="flex items-center justify-between gap-3 rounded-xl border border-border/60 bg-background/30 px-3 py-3 transition-colors hover:border-target-gold/50 hover:bg-target-gold/5"
    >
      <div>
        <div className="text-sm font-medium text-foreground">{formatDateLabel(day.date)}</div>
        <div className="numeral mt-0.5 text-xs text-muted-foreground">
          {tr("共 {total} 支 · 有效 {success} · fail {fail}", {
          total: day.total,
          success: day.success,
          fail: day.fail,
          })}

        </div>
      </div>
      <div className="flex items-center gap-3">
        <span className="numeral text-lg font-semibold text-primary">
          {formatRate(day.successRate)}
        </span>
        <ChevronRight className="h-4 w-4 text-muted-foreground" />
      </div>
    </Link>
  );
}

export default function HistoryPage() {
  return (
    <AuthGate>
      <AppShell>
        <HistoryContent />
      </AppShell>
    </AuthGate>
  );
}

function HistoryContent() {
  const [days, setDays] = useState(30);
  const [jumpDate, setJumpDate] = useState("");
  const [, navigate] = useLocation();
  const historyQuery = trpc.shots.history.useQuery({ days });

  if (historyQuery.isLoading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center text-muted-foreground">
        <Loader2 className="h-6 w-6 animate-spin" />
      </div>
    );
  }

  if (historyQuery.error || !historyQuery.data) {
    return (
      <Card className="border-fail/40 bg-fail/5">
        <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
          <AlertTriangle className="h-6 w-6 text-fail" />
          <p className="text-sm text-foreground">{tr("無法載入歷史紀錄。")}</p>
          <Button variant="outline" size="sm" onClick={() => void historyQuery.refetch()}>
            <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
            {tr("再試")}
          </Button>
        </CardContent>
      </Card>
    );
  }

  const { totals, days: dayList, jointOutOfRange, firstPracticeDate, to } = historyQuery.data;
  const daysWithRecords = dayList.filter(day => day.total > 0).reverse();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-foreground">{tr("歷史紀錄")}</h1>
          <p className="text-sm text-muted-foreground">
            {firstPracticeDate
              ? tr("由 {date} 開始有紀錄", { date: formatDateLabel(firstPracticeDate) })
              : tr("尚未有紀錄")}
          </p>
        </div>
        <div className="flex items-center gap-1 rounded-full border border-border/70 bg-card/50 p-1">
          {RANGES.map(range => (
            <button
              key={range.days}
              type="button"
              onClick={() => setDays(range.days)}
              className={cn(
                "rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors",
                days === range.days
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {tr(range.label)}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border/60 bg-card/40 px-3 py-2.5">
        <label htmlFor="jump-date" className="text-sm text-muted-foreground">
          {tr("跳去某一日")}

        </label>
        <Input
          id="jump-date"
          type="date"
          className="h-9 w-[10.5rem]"
          max={to}
          value={jumpDate}
          onChange={event => {
            const value = event.target.value;
            setJumpDate(value);
            if (isValidDateString(value)) navigate(`/history/${value}`);
          }}
        />
        <span className="text-xs leading-relaxed text-muted-foreground">
          {tr("所有紀錄都保存在伺服器，可直接選擇日期查看當天每一支箭。")}

        </span>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <SummaryTile label={tr("近 {days} 日總箭數", { days })} value={totals.total} />
        <SummaryTile label={tr("有效練習")} value={totals.success} tone="success" />
        <SummaryTile label="fail" value={totals.fail} tone="fail" />
        <SummaryTile
          label={tr("成功率")}
          value={totals.total > 0 ? formatRate(totals.successRate) : "—"}
          tone="gold"
        />
      </div>

      <Card className="border-border/70 bg-card/60">
        <CardHeader className="pb-2">
          <CardTitle className="text-base">{tr("逐日箭數")}</CardTitle>
          <p className="text-xs text-muted-foreground">
            {tr("金色 = 有效練習，紅色 = fail（同一天疊加計算）")}

          </p>
        </CardHeader>
        <CardContent>
          <DayBars days={dayList} />
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <Card className="border-border/70 bg-card/60">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">{tr("每日練習量")}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {daysWithRecords.length === 0 && (
              <p className="py-6 text-center text-sm text-muted-foreground">
                {tr("這段時間尚未有紀錄。")}

              </p>
            )}
            {daysWithRecords.map(day => (
              <DayRow key={day.date} day={day} />
            ))}
          </CardContent>
        </Card>

        <Card className="border-border/70 bg-card/60 lg:self-start">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">{tr("最常 out of range")}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {jointOutOfRange.length === 0 && (
              <p className="text-sm leading-relaxed text-muted-foreground">
                {tr("近 {days} 日沒有關節角度出界，繼續保持。", { days })}

              </p>
            )}
            {jointOutOfRange.map(item => (
              <div
                key={item.jointName}
                className="flex items-center justify-between rounded-lg border border-border/60 bg-background/30 px-3 py-2 text-sm"
              >
                <span className="text-foreground">{item.jointName}</span>
                <span className="numeral text-fail">{tr("{count} 支", { count: item.count })}</span>
              </div>
            ))}
            {jointOutOfRange.length > 0 && (
              <p className="pt-1 text-xs leading-relaxed text-muted-foreground">
                {tr("這個數字可以幫你看出哪個關節最需要調整或再加練習。")}

              </p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
