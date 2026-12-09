import { AppShell } from "@/components/archery/AppShell";
import { tr } from "@/lib/i18n";
import { AuthGate } from "@/components/archery/AuthGate";
import { Disclosure } from "@/components/archery/Disclosure";
import { ProfileManager } from "@/components/archery/ProfileManager";
import { JointAngleReference } from "@/components/archery/JointAngleReference";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { errorMessage } from "@/lib/errors";
import { trpc } from "@/lib/localClient";
import { cn } from "@/lib/utils";
import {
  ANGLE_DEFS,
  angleGroupLabel,
  angleLabel,
  type AngleGroup,
  type AngleId,
} from "@shared/angles";
import { AlertTriangle, Loader2, Plus, RefreshCw, Save, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

type Row = {
  key: string;
  name: string;
  min: string;
  max: string;
  /** 係唔係一開始嘅預設值（未設定過）。 */
  configured: boolean;
  /** 呢個關節量度邊個 MediaPipe 角度。「none」= 只可以手動輸入。 */
  angleId: AngleId | "none";
};

const ANGLE_GROUPS: AngleGroup[] = ["shoulder", "arm", "leg"];

function newRow(): Row {
  return {
    key: crypto.randomUUID(),
    name: "",
    min: "0",
    max: "180",
    configured: false,
    angleId: "none",
  };
}

export default function SettingsPage() {
  return (
    <AuthGate>
      <AppShell>
        <SettingsContent />
      </AppShell>
    </AuthGate>
  );
}

function SettingsContent() {
  const utils = trpc.useUtils();
  const jointsQuery = trpc.joints.list.useQuery();
  const [rows, setRows] = useState<Row[]>([]);
  const loaded = useRef(false);
  const [referenceAngleId, setReferenceAngleId] = useState<AngleId>("left_shoulder_line");
  const [referenceOpen, setReferenceOpen] = useState(false);
  const referenceRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (loaded.current || !jointsQuery.data) return;
    setRows(
      jointsQuery.data.map(joint => ({
        key: `joint-${joint.id}`,
        name: joint.name,
        min: String(joint.minAngle),
        max: String(joint.maxAngle),
        configured: joint.rangeConfigured,
        angleId: joint.angleId,
      })),
    );
    loaded.current = true;
  }, [jointsQuery.data]);

  const saveMutation = trpc.joints.save.useMutation({
    onSuccess: list => {
      utils.joints.list.setData(undefined, list);
      void utils.shots.today.invalidate();
      setRows(
        list.map(joint => ({
          key: `joint-${joint.id}`,
          name: joint.name,
          min: String(joint.minAngle),
          max: String(joint.maxAngle),
          configured: joint.rangeConfigured,
          angleId: joint.angleId,
        })),
      );
      toast.success(tr("已儲存，之後記錄的箭將使用新範圍。"));
    },
    onError: error => toast.error(errorMessage(error)),
  });

  /** 已經用咗嘅角度：喺下拉選單度停用，唔可以重複揀。 */
  const usedAngleIds = new Set<AngleId>(
    rows.map(row => row.angleId).filter((id): id is AngleId => id !== "none"),
  );

  const update = (key: string, patch: Partial<Row>) => {
    setRows(previous => previous.map(row => (row.key === key ? { ...row, ...patch } : row)));
  };

  const showReference = (id: AngleId) => {
    setReferenceAngleId(id);
    setReferenceOpen(true);
    requestAnimationFrame(() => referenceRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };

  const save = () => {
    if (rows.length === 0) {
      toast.error(tr("最少要有一個關節角度。"));
      return;
    }

    const used = new Set<AngleId>();
    const payload: {
      angleId: AngleId;
      minAngle: number;
      maxAngle: number;
    }[] = [];

    for (const row of rows) {
      if (row.angleId === "none") {
        toast.error(tr("每個關節均須選擇一個角度。"));
        return;
      }
      if (used.has(row.angleId)) {
        toast.error(tr("「{angle}」重複了，同一個角度只能選一次。", { angle: angleLabel(row.angleId) }));
        return;
      }
      used.add(row.angleId);
      const name = angleLabel(row.angleId);

      const minAngle = Number(row.min);
      const maxAngle = Number(row.max);
      if (!Number.isFinite(minAngle) || !Number.isFinite(maxAngle) || row.min.trim() === "" || row.max.trim() === "") {
        toast.error(tr("「{name}」的角度必須是數字。", { name }));
        return;
      }
      if (minAngle >= maxAngle) {
        toast.error(tr("「{name}」的下限必須小於上限。", { name }));
        return;
      }

      payload.push({ angleId: row.angleId, minAngle, maxAngle });
    }

    saveMutation.mutate({ joints: payload });
  };

  if (jointsQuery.isLoading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center text-muted-foreground">
        <Loader2 className="h-6 w-6 animate-spin" />
      </div>
    );
  }

  // 載入失敗就唔顯示表單：儲存係「整份覆寫」，
  // 用一片空白去儲存會清走射手原本嘅關節同 range。
  if (jointsQuery.error || !jointsQuery.data) {
    return (
      <Card className="border-fail/40 bg-fail/5">
        <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
          <AlertTriangle className="h-6 w-6 text-fail" />
          <p className="text-sm leading-relaxed text-foreground">
            {tr("無法載入關節設定，暫停修改以保留原有設定。請重試。")}
          </p>
          <Button variant="outline" size="sm" onClick={() => void jointsQuery.refetch()}>
            <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
            {tr("再試")}
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <Disclosure title={tr("關節角度與可接受範圍")}>
        <p className="text-sm leading-relaxed text-muted-foreground">
          {tr("全部已設定的關節角度均在範圍內，才計入有效練習；任何一個超出範圍即為未達標。")}
        </p>
        <div ref={referenceRef} className="scroll-mt-20">
          <JointAngleReference
            angleId={referenceAngleId}
            open={referenceOpen}
            onOpenChange={setReferenceOpen}
            onAngleChange={setReferenceAngleId}
          />
        </div>
        <div className="space-y-4">
          <div className="hidden gap-3 px-1 text-xs text-muted-foreground sm:grid sm:grid-cols-[minmax(0,1fr)_100px_100px_40px]">
            <span>{tr("關節角度")}</span>
            <span>{tr("下限（°）")}</span>
            <span>{tr("上限（°）")}</span>
            <span />
          </div>

          {rows.map(row => (
            <div
              key={row.key}
              className="grid gap-3 rounded-xl border border-border/60 bg-background/30 p-3 sm:grid-cols-[minmax(0,1fr)_100px_100px_40px] sm:items-center sm:border-0 sm:bg-transparent sm:p-1"
            >
              <div className="space-y-1">
                <select
                  value={row.angleId === "none" ? "" : row.angleId}
                  aria-label={tr("關節角度")}
                  onChange={event => {
                    const id = event.target.value as AngleId;
                    update(row.key, { angleId: id });
                    setReferenceAngleId(id);
                  }}
                  className="h-9 w-full rounded-md border border-border/60 bg-background/40 px-2 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring/30"
                >
                  <option value="" disabled>
                    {tr("請選擇角度")}
                  </option>
                  {ANGLE_GROUPS.map(group => (
                    <optgroup key={group} label={angleGroupLabel(group)}>
                      {ANGLE_DEFS.filter(def => def.group === group).map(def => (
                        <option
                          key={def.id}
                          value={def.id}
                          disabled={usedAngleIds.has(def.id) && row.angleId !== def.id}
                        >
                          {tr(def.label)}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
                <span className="block text-xs leading-relaxed text-muted-foreground">
                  {row.angleId === "none"
                    ? tr("尚未選擇角度")
                    : tr("鏡頭自動量度")}
                </span>
                {row.angleId !== "none" && (
                  <button
                    type="button"
                    className="min-h-11 text-xs font-medium text-target-gold underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring"
                    aria-label={tr("查看 {angle} 的位置", { angle: angleLabel(row.angleId) })}
                    onClick={() => showReference(row.angleId as AngleId)}
                  >
                    {tr("查看位置")}
                  </button>
                )}
                {!row.configured && (
                  <span className="flex items-center gap-1 text-xs text-target-gold">
                    <AlertTriangle className="h-3 w-3" />
                    {tr("未設定，暫用 0–180°")}

                  </span>
                )}
              </div>

              <Input
                className="numeral text-center"
                inputMode="decimal"
                value={row.min}
                aria-label={tr("{name} 下限", { name: tr(row.name || "關節角度") })}
                onChange={event =>
                  update(row.key, {
                    min: /^-?\d*\.?\d*$/.test(event.target.value) ? event.target.value : row.min,
                  })
                }
              />
              <Input
                className="numeral text-center"
                inputMode="decimal"
                value={row.max}
                aria-label={tr("{name} 上限", { name: tr(row.name || "關節角度") })}
                onChange={event =>
                  update(row.key, {
                    max: /^-?\d*\.?\d*$/.test(event.target.value) ? event.target.value : row.max,
                  })
                }
              />

              <Button
                variant="ghost"
                size="icon"
                aria-label={tr("刪除這個關節角度")}
                className="justify-self-end text-muted-foreground hover:text-fail"
                disabled={rows.length <= 1}
                onClick={() => setRows(previous => previous.filter(item => item.key !== row.key))}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          ))}

          <div className="flex flex-wrap items-center gap-3 border-t border-border/50 pt-4">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={rows.length >= 12}
              onClick={() => setRows(previous => [...previous, newRow()])}
            >
              <Plus className="mr-1.5 h-3.5 w-3.5" />
              {tr("新增一個關節角度")}

            </Button>
            <Button onClick={save} disabled={saveMutation.isPending} className={cn("sm:ml-auto")}>
              {saveMutation.isPending ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Save className="mr-2 h-4 w-4" />
              )}
              {tr("儲存設定")}

            </Button>
          </div>

          <p className="text-xs leading-relaxed text-muted-foreground">
            {tr(
              "最多 12 個關節角度。變更只影響新紀錄，既有紀錄保留原有範圍。",
            )}
          </p>
        </div>
      </Disclosure>

      <ProfileManager />
    </div>
  );
}
