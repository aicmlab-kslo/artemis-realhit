import { AppShell } from "@/components/archery/AppShell";
import { tr } from "@/lib/i18n";
import { AuthGate } from "@/components/archery/AuthGate";
import { ConfirmAction } from "@/components/archery/ConfirmAction";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { errorMessage } from "@/lib/errors";
import { trpc } from "@/lib/localClient";
import { cn } from "@/lib/utils";
import {
  formatAngle,
  formatDateLabel,
  formatRate,
  formatTimeHK,
  isValidDateString,
} from "@shared/date";
import { AlertTriangle, ArrowLeft, Loader2, RefreshCw, Trash2 } from "lucide-react";
import { Link, useParams } from "wouter";
import { toast } from "sonner";
import NotFound from "./NotFound";

export default function DayDetail() {
  return (
    <AuthGate>
      <AppShell>
        <DayDetailContent />
      </AppShell>
    </AuthGate>
  );
}

function DayDetailContent() {
  const params = useParams<{ date: string }>();
  const date = params.date ?? "";
  const valid = isValidDateString(date);

  const utils = trpc.useUtils();
  const dayQuery = trpc.shots.byDate.useQuery({ date }, { enabled: valid });

  const removeShot = trpc.shots.remove.useMutation({
    onSuccess: today => {
      utils.shots.today.setData(undefined, today);
      void utils.shots.byDate.invalidate();
      void utils.shots.history.invalidate();
      toast.success(tr("已刪除該支箭。"));
    },
    onError: error => toast.error(errorMessage(error)),
  });

  // 日期格式錯誤視為不存在的路徑。
  if (!valid) return <NotFound />;

  if (dayQuery.isLoading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center text-muted-foreground">
        <Loader2 className="h-6 w-6 animate-spin" />
      </div>
    );
  }

  if (dayQuery.error || !dayQuery.data) {
    return (
      <Card className="border-fail/40 bg-fail/5">
        <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
          <AlertTriangle className="h-6 w-6 text-fail" />
          <p className="text-sm text-foreground">{tr("無法載入這天的紀錄。")}</p>
          <Button variant="outline" size="sm" onClick={() => void dayQuery.refetch()}>
            <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
            {tr("再試")}

          </Button>
        </CardContent>
      </Card>
    );
  }

  const { totals, shots } = dayQuery.data;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Button asChild variant="ghost" size="sm" className="text-muted-foreground">
            <Link href="/history">
              <ArrowLeft className="mr-1.5 h-3.5 w-3.5" />
              {tr("歷史")}

            </Link>
          </Button>
          <div>
            <h1 className="text-lg font-bold text-foreground">{formatDateLabel(dayQuery.data.date)}</h1>
            <p className="numeral text-sm text-muted-foreground">
              {tr("共 {total} 支 · 有效 {success} · 未達標 {fail}", {
                total: totals.total,
                success: totals.success,
                fail: totals.fail,
              })}
              {totals.total > 0 ? ` · ${tr("{rate} 成功率", { rate: formatRate(totals.successRate) })}` : ""}

            </p>
          </div>
        </div>
        <span className="numeral text-3xl font-semibold text-primary">{totals.success}</span>
      </div>

      <Card className="border-border/70 bg-card/60">
        <CardHeader className="pb-3">
          <CardTitle className="text-base">{tr("每支箭的關節角度")}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {shots.length === 0 && (
            <p className="py-6 text-center text-sm text-muted-foreground">
              {tr("這天沒有紀錄。")}

            </p>
          )}

          {shots.map((shot, index) => (
            <div
              key={shot.id}
              className="rounded-xl border border-border/60 bg-background/30 p-3"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="numeral text-sm text-muted-foreground">#{index + 1}</span>
                  <span
                    className={cn(
                      "rounded-full border px-2.5 py-0.5 text-xs font-medium",
                      shot.isSuccess
                        ? "border-success/40 bg-success/10 text-success"
                        : "border-fail/40 bg-fail/10 text-fail",
                    )}
                  >
                    {shot.isSuccess ? tr("有效練習") : tr("未達標")}
                  </span>
                  <span className="numeral text-xs text-muted-foreground">
                    {formatTimeHK(shot.shotAt)}
                  </span>
                </div>

                <ConfirmAction
                  title={tr("刪除這支箭？")}
                  description={tr("刪除後，當天的總數與有效練習數會立即更新，無法復原。")}
                  confirmLabel={tr("刪除")}
                  onConfirm={() => removeShot.mutate({ id: shot.id })}
                  trigger={
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={tr("刪除第 {index} 支箭", { index: index + 1 })}
                      disabled={removeShot.isPending}
                      className="h-8 w-8 text-muted-foreground hover:text-fail"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  }
                />
              </div>

              <div className="mt-2.5 flex flex-wrap gap-2">
                {shot.angles.map(angle => (
                  <span
                    key={angle.jointName}
                    className={cn(
                      "rounded-lg border px-2 py-1 text-xs",
                      angle.inRange
                        ? "border-success/40 bg-success/10 text-success"
                        : "border-fail/40 bg-fail/10 text-fail",
                    )}
                  >
                    {tr(angle.jointName)}{" "}
                    <span className="numeral font-semibold">{formatAngle(angle.angle)}°</span>
                    <span className="ml-1 text-muted-foreground">
                      （{formatAngle(angle.minAngle)}–{formatAngle(angle.maxAngle)}°）
                    </span>
                  </span>
                ))}
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
