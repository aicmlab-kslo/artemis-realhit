import { ConfirmAction } from "@/components/archery/ConfirmAction";
import { Disclosure } from "@/components/archery/Disclosure";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { errorMessage } from "@/lib/errors";
import { tr } from "@/lib/i18n";
import { useStoreSnapshot } from "@/lib/localClient";
import {
  createProfile,
  deleteProfile,
  exportBackup,
  importBackup,
  renameProfile,
  switchProfile,
} from "@/lib/localStore";
import { cn } from "@/lib/utils";
import { Check, Download, Pencil, Plus, Trash2, Upload } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";

/** 本機使用者各自保存關節範圍及紀錄，並可匯出或匯入備份。 */
export function ProfileManager() {
  const { profiles, activeId } = useStoreSnapshot();
  const [newName, setNewName] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState("");
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const handleCreate = async () => {
    try {
      setBusy(true);
      await createProfile(newName);
      setNewName("");
      toast.success(tr("已新增使用者。"));
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  const handleRename = async (id: string) => {
    try {
      await renameProfile(id, editingName);
      setEditingId(null);
      toast.success(tr("已改名。"));
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  const handleExport = async () => {
    try {
      const backup = await exportBackup();
      const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      const stamp = new Date().toISOString().slice(0, 10);
      link.href = url;
      link.download = `artemis-realthit-${stamp}.json`;
      link.click();
      URL.revokeObjectURL(url);
      toast.success(tr("已匯出備份。"));
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  const handleImport = async (file: File) => {
    try {
      const text = await file.text();
      const count = await importBackup(JSON.parse(text));
      toast.success(tr("已匯入 {count} 位使用者的紀錄。", { count }));
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  return (
    <Disclosure title={tr("本機使用者")}>
      <div className="space-y-3 text-sm">
        <p className="text-xs leading-relaxed text-muted-foreground">
          {tr("紀錄僅儲存於本機，不會上傳。換機或清除瀏覽器資料前，請先匯出備份。")}
        </p>

        <div className="space-y-2">
          {profiles.map(profile => {
            const active = profile.id === activeId;
            return (
              <div
                key={profile.id}
                className={cn(
                  "flex items-center gap-2 rounded-xl border px-3 py-2",
                  active ? "border-target-gold/50 bg-target-gold/5" : "border-border/60 bg-background/40",
                )}
              >
                {editingId === profile.id ? (
                  <>
                    <Input
                      value={editingName}
                      autoFocus
                      className="h-8"
                      onChange={event => setEditingName(event.target.value)}
                      onKeyDown={event => {
                        if (event.key === "Enter") void handleRename(profile.id);
                        if (event.key === "Escape") setEditingId(null);
                      }}
                    />
                    <Button size="sm" onClick={() => void handleRename(profile.id)}>
                      {tr("儲存")}
                    </Button>
                  </>
                ) : (
                  <>
                    <span className="min-w-0 flex-1 truncate">
                      {profile.name}
                      {active && (
                        <span className="ml-2 inline-flex items-center gap-1 rounded-full bg-target-gold/15 px-2 py-0.5 text-[10px] text-target-gold">
                          <Check className="h-3 w-3" />
                          {tr("使用中")}
                        </span>
                      )}
                    </span>
                    {!active && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          void switchProfile(profile.id);
                          toast.success(tr("已切換使用者。"));
                        }}
                      >
                        {tr("切換")}
                      </Button>
                    )}
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label={tr("改名")}
                      className="h-8 w-8 text-muted-foreground"
                      onClick={() => {
                        setEditingId(profile.id);
                        setEditingName(profile.name);
                      }}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <ConfirmAction
                      title={tr("刪除「{name}」？", { name: profile.name })}
                      description={tr("此使用者的所有關節設定及箭數紀錄將一併刪除，無法復原。")}
                      confirmLabel={tr("刪除")}
                      onConfirm={() => {
                        void deleteProfile(profile.id);
                        toast.success(tr("已刪除使用者。"));
                      }}
                      trigger={
                        <Button
                          size="icon"
                          variant="ghost"
                          aria-label={tr("刪除使用者")}
                          className="h-8 w-8 text-muted-foreground hover:text-fail"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      }
                    />
                  </>
                )}
              </div>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <Input
            value={newName}
            placeholder={tr("新使用者名字")}
            className="h-9"
            onChange={event => setNewName(event.target.value)}
            onKeyDown={event => {
              if (event.key === "Enter" && newName.trim().length > 0) void handleCreate();
            }}
          />
          <Button
            size="sm"
            disabled={busy || newName.trim().length === 0}
            onClick={() => void handleCreate()}
          >
            <Plus className="mr-1.5 h-3.5 w-3.5" />
            {tr("新增")}
          </Button>
        </div>

        <div className="flex flex-wrap gap-2 border-t border-border/50 pt-3">
          <Button size="sm" variant="outline" onClick={() => void handleExport()}>
            <Download className="mr-1.5 h-3.5 w-3.5" />
            {tr("匯出備份")}
          </Button>
          <Button size="sm" variant="outline" onClick={() => fileRef.current?.click()}>
            <Upload className="mr-1.5 h-3.5 w-3.5" />
            {tr("匯入備份")}
          </Button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json"
            className="hidden"
            onChange={event => {
              const file = event.target.files?.[0];
              if (file) void handleImport(file);
              event.target.value = "";
            }}
          />
        </div>
      </div>
    </Disclosure>
  );
}
