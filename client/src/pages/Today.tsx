import { AppShell } from "@/components/archery/AppShell";
import { AuthGate } from "@/components/archery/AuthGate";
import { ConfirmAction } from "@/components/archery/ConfirmAction";
import { Disclosure } from "@/components/archery/Disclosure";
import { LiveCoachPanel } from "@/components/archery/LiveCoachPanel";
import { EffectiveAnglesCard } from "@/components/archery/EffectiveAnglesCard";
import { ShotStrip } from "@/components/archery/ShotStrip";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { FrameInfo } from "@/hooks/usePoseDetection";
import { errorMessage } from "@/lib/errors";
import { trpc } from "@/lib/localClient";
import { cn } from "@/lib/utils";
import type { Sensitivity } from "@shared/autoShot";
import type { AngleId } from "@shared/angles";
import { formatAngle, monthLabel } from "@shared/date";
import type { PoseSide } from "@shared/pose";
import { AlertTriangle, Loader2, RefreshCw, Undo2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { tr } from "@/lib/i18n";
import { Link } from "wouter";

const AUTO_COUNT_KEY = "archery.autoCount";
const SENSITIVITY_KEY = "archery.autoSensitivity";

function readAutoCount(): boolean {
  try {
    const stored = localStorage.getItem(AUTO_COUNT_KEY);
    return stored === null ? true : stored === "1";
  } catch {
    return true;
  }
}

function readSensitivity(): Sensitivity {
  try {
    const stored = localStorage.getItem(SENSITIVITY_KEY);
    return stored === "low" || stored === "high" ? stored : "normal";
  } catch {
    return "normal";
  }
}

function remember(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // 私密模式之類：唔緊要，下次預設。
  }
}

/** 玩家揀嘅手：決定一鍵接駁用左定右邊嘅角度。 */
function sideAngleIds(side: PoseSide | "auto"): AngleId[] {
  const picked: "left" | "right" = side === "left" ? "left" : "right";
  return [`${picked}_shoulder_line`, `${picked}_elbow`, `${picked}_wrist`] as AngleId[];
}

/** 由關節名猜係邊個角度（肩／肘／手腕），猜唔中或者已經用過就 null。 */
function guessAngleId(name: string, order: AngleId[], used: Set<AngleId>): AngleId | null {
  const candidates: [RegExp, number][] = [
    [/肩/, 0],
    [/肘/, 1],
    [/手腕|腕/, 2],
  ];
  for (const [pattern, index] of candidates) {
    const candidate = order[index];
    if (pattern.test(name) && !used.has(candidate)) return candidate;
  }
  return null;
}

function LoadingState() {
  return (
    <div className="flex min-h-[40vh] flex-col items-center justify-center gap-3 text-muted-foreground">
      <Loader2 className="h-6 w-6 animate-spin" />
      <p className="text-sm">{tr("正在載入今日紀錄…")}</p>
    </div>
  );
}

function ErrorState({ onRetry }: { onRetry: () => void }) {
  return (
    <Card className="border-fail/40 bg-fail/5">
      <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
        <AlertTriangle className="h-6 w-6 text-fail" />
        <p className="text-sm text-foreground">{tr("無法載入紀錄，可能是網絡問題。")}</p>
        <Button variant="outline" size="sm" onClick={onRetry}>
          <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
{tr("再試")}
        </Button>
      </CardContent>
    </Card>
  );
}

export default function Today() {
  return (
    <AuthGate>
      <AppShell>
        <TodayContent />
      </AppShell>
    </AuthGate>
  );
}

function TodayContent() {
  const utils = trpc.useUtils();
  const todayQuery = trpc.shots.today.useQuery();
  const jointsQuery = trpc.joints.list.useQuery();
  const summaryQuery = trpc.shots.summary.useQuery();

  const [detecting, setDetecting] = useState(false);

  // 練習中收埋手機底部導覽，令鏡頭畫面用盡螢幕
  useEffect(() => {
    document.documentElement.classList.toggle("detecting", detecting);
    return () => document.documentElement.classList.remove("detecting");
  }, [detecting]);
  const [side, setSide] = useState<PoseSide | "auto">("auto");
  const [autoCount, setAutoCount] = useState(readAutoCount);
  const [sensitivity, setSensitivity] = useState<Sensitivity>(readSensitivity);

  const jointsData = jointsQuery.data;
  const lastShotData = todayQuery.data?.lastShot ?? null;

  useEffect(() => {
    remember(AUTO_COUNT_KEY, autoCount ? "1" : "0");
  }, [autoCount]);

  useEffect(() => {
    remember(SENSITIVITY_KEY, sensitivity);
  }, [sensitivity]);



  const refreshAfterChange = () => {
    void utils.shots.today.invalidate();
    void utils.shots.summary.invalidate();
    void utils.shots.history.invalidate();
  };

  /** 鏡頭判斷到一支箭：即刻同射手嘅 range 比對、記錄落嚟。 */
  const [onlyEffective, setOnlyEffective] = useState(false);

  const addAutoShot = trpc.shots.add.useMutation({
    onSuccess: result => {
      utils.shots.today.setData(undefined, result.today);
      refreshAfterChange();
      const outOfRange = result.shot.angles.filter(angle => !angle.inRange);
      if (result.shot.isSuccess) {
        toast.success(tr("已計一支：有效練習 ✓（今日 {count} 支）", { count: result.today.totals.success }));
      } else {
        toast(
        tr("已計一支：fail（{joints} out of range）", {
        joints: outOfRange.map(angle => angle.jointName).join("、"),
        }),
        { description: tr("這支不計入有效練習。延遲鏡頭已保留剛才那支箭的片段，可以慢慢查看。") },
        );
      }
    },
    onError: error => toast.error(errorMessage(error)),
  });

  const handleAutoShot = (frame: FrameInfo) => {
    const list = jointsQuery.data ?? [];
    if (list.length === 0) {
      toast.error(tr("偵測到放箭，但「設定」裡仍未有關節，所以沒有記錄。"));
      return;
    }
    const angles: { jointId: number; angle: number }[] = [];
    for (const joint of list) {
      if (joint.angleId === "none") continue;
      const value = frame.angles[joint.angleId];
      // 鏡頭睇唔到嘅關節（例如半身取景見唔到髖關節）唔計入判斷，
      // 唔好因為咁樣而漏咗成支箭。
      if (typeof value !== "number") continue;
      angles.push({ jointId: joint.id, angle: value });
    }
    if (angles.length === 0) {
      toast.error(tr("偵測到放箭，但鏡頭這一刻量不到任何關節讀數，所以沒有記錄。"));
      return;
    }
    addAutoShot.mutate({ angles, source: "auto" });
  };

  /** 一鍵將關節接去鏡頭偵測（用名關鍵字，唔中就跟肩／肘／腕順序補上）。 */
  const saveJoints = trpc.joints.save.useMutation({
    onSuccess: list => {
      utils.joints.list.setData(undefined, list);
      toast.success(tr("已幫你接好鏡頭偵測。"));
    },
    onError: error => toast.error(errorMessage(error)),
  });

  /** 一鍵將手上嘅關節接去鏡頭角度（按名／按順序），用當前嘅手。 */
  const handleQuickMap = () => {
    const list = jointsQuery.data ?? [];
    if (list.length === 0) return;
    const order = sideAngleIds(side);
    const used = new Set<AngleId>();
    const payload = list.map(joint => {
      const current = joint.angleId === "none" ? null : (joint.angleId as AngleId);
      const angleId: AngleId =
        (current && !used.has(current) ? current : null) ??
        guessAngleId(joint.name, order, used) ??
        order.find(id => !used.has(id)) ??
        order[0];
      used.add(angleId);
      return { angleId, minAngle: joint.minAngle, maxAngle: joint.maxAngle };
    });
    if (new Set(payload.map(row => row.angleId)).size !== payload.length) {
      toast.error(tr("關節數目多於可接駁的角度，請在「設定」自行選擇。"));
      return;
    }
    saveJoints.mutate({ joints: payload });
  };

  const removeShot = trpc.shots.remove.useMutation({
    onSuccess: today => {
      utils.shots.today.setData(undefined, today);
      refreshAfterChange();
      toast.success(tr("已刪除該支箭。"));
    },
    onError: error => toast.error(errorMessage(error)),
  });

  if (todayQuery.isLoading || jointsQuery.isLoading) return <LoadingState />;
  if (todayQuery.error || jointsQuery.error) {
    return (
      <ErrorState
        onRetry={() => {
          void todayQuery.refetch();
          void jointsQuery.refetch();
        }}
      />
    );
  }

  const today = todayQuery.data!;
  const joints = jointsQuery.data ?? [];
  const lastShot = today.shots.length > 0 ? today.shots[today.shots.length - 1] : null;
  const mappedJoints = joints.filter(joint => joint.angleId !== "none");
  const autoReady = joints.length > 0 && mappedJoints.length === joints.length;

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:gap-6">
        <div className="min-w-0">
          {/* 延遲鏡頭同計數器：同一個區塊 */}
          <LiveCoachPanel
            onRunningChange={setDetecting}
            side={side}
            onSideChange={setSide}
            joints={mappedJoints}
            auto={{
              enabled: autoCount,
              onEnabledChange: setAutoCount,
              sensitivity,
              onSensitivityChange: setSensitivity,
              ready: autoReady,
              onQuickMap: handleQuickMap,
              onShot: handleAutoShot,
            }}
            date={today.date}
            totals={today.totals}
            monthLabel={monthLabel(today.date)}
            monthTotals={summaryQuery.data?.month.totals}
            shots={today.shots}
          />
        </div>

        <div className="space-y-3 lg:self-start">
      {today.hasUnconfiguredJoints && (
        <div className="hide-in-focus flex items-center gap-2 rounded-xl border border-target-gold/40 bg-target-gold/5 px-3 py-2">
          <AlertTriangle className="h-4 w-4 shrink-0 text-target-gold" />
          <p className="min-w-0 flex-1 text-xs leading-relaxed text-foreground sm:text-sm">
            {tr("尚未設定關節 range（現用 0–180°），判斷未準確。")}
          </p>
          <Button asChild size="sm" className="shrink-0">
            <Link href="/settings">{tr("設定")}</Link>
          </Button>
        </div>
      )}

          <Disclosure
            title={tr("今日每支箭")}
            hint={tr("{count} 支", { count: today.totals.total })}
          >
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant={onlyEffective ? "default" : "outline"}
                onClick={() => setOnlyEffective(true)}
              >
                {tr("只顯示有效練習")}
              </Button>
              <Button
                type="button"
                size="sm"
                variant={onlyEffective ? "outline" : "default"}
                onClick={() => setOnlyEffective(false)}
              >
                {tr("顯示全部")}
              </Button>
            </div>
            <ShotStrip
              shots={onlyEffective ? today.shots.filter(shot => shot.isSuccess) : today.shots}
            />
            <EffectiveAnglesCard shots={today.shots} />

            <div className="flex flex-wrap items-center gap-2 border-t border-border/50 pt-3">
              {lastShot && (
                <ConfirmAction
                  title={tr("撤銷上一支箭？")}
                  description={tr(
                    "會刪除今日第 {index} 支箭（{result}）{auto}，數字會立即更新，刪除後無法復原。",
                    {
                      index: today.totals.total,
                      result: lastShot.isSuccess ? tr("有效練習") : "fail",
                      auto: lastShot.source === "auto" ? tr("，也就是鏡頭剛剛自動記錄的那支") : "",
                    },
                  )}
                  confirmLabel={tr("刪除")}
                  onConfirm={() => removeShot.mutate({ id: lastShot.id })}
                  trigger={
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={removeShot.isPending}
                      className="text-muted-foreground hover:text-fail"
                    >
                      <Undo2 className="mr-1.5 h-3.5 w-3.5" />
                      {tr("撤銷上一支")}
                    </Button>
                  }
                />
              )}
              <Button asChild variant="ghost" size="sm" className="text-muted-foreground">
                <Link href="/history">{tr("查看歷史紀錄")}</Link>
              </Button>
            </div>
          </Disclosure>

          <Disclosure
            title={tr("關節 range")}
            hint={
              joints.length > 0
                ? tr("{count} 個關節", { count: joints.length })
                : tr("未設定")
            }
          >
            <div className="space-y-2">
              {joints.length === 0 ? (
                <p className="text-sm text-muted-foreground">{tr("尚未設定任何關節。")}</p>
              ) : (
                joints.map(joint => (
                  <div
                    key={joint.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-border/60 bg-background/40 px-3 py-2"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm text-foreground">{joint.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {joint.angleId === "none" ? tr("手動輸入") : tr("鏡頭自動量度")}
                      </p>
                    </div>
                    <span
                      className={cn(
                        "numeral shrink-0 text-sm",
                        joint.rangeConfigured ? "text-foreground" : "text-muted-foreground",
                      )}
                    >
                      {formatAngle(joint.minAngle)}–{formatAngle(joint.maxAngle)}°
                    </span>
                  </div>
                ))
              )}
            </div>
            {joints.some(joint => !joint.rangeConfigured) && (
              <p className="text-xs leading-relaxed text-muted-foreground">
                {tr(
                  "部分關節仍使用預設 0–180°。請填寫標準值（例如肩 170–180、肘 90–110、腕 165–180），判斷才準確。",
                )}
              </p>
            )}
            <Button asChild variant="outline" size="sm" className="w-full">
              <Link href="/settings">{tr("修改關節與 range")}</Link>
            </Button>
          </Disclosure>
        </div>
      </div>
    </div>
  );
}
