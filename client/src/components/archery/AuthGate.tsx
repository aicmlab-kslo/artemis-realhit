import { useStoreSnapshot } from "@/lib/localClient";
import { initStore } from "@/lib/localStore";
import { Loader2 } from "lucide-react";
import { useEffect, type ReactNode } from "react";
import { tr } from "@/lib/i18n";

function LoadingScreen() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 text-muted-foreground">
      <Loader2 className="h-6 w-6 animate-spin" />
      <p className="text-sm">{tr("載入中…")}</p>
    </div>
  );
}

let started = false;

/**
 * 本機模式：冇帳號、冇登入，只要等本機資料（IndexedDB）載入完成就入得。
 * 檔名保留 AuthGate，係為咗唔需要改動每一頁嘅 import。
 */
export function AuthGate({ children }: { children: ReactNode }) {
  const snapshot = useStoreSnapshot();

  useEffect(() => {
    if (started) return;
    started = true;
    void initStore();
  }, []);

  if (!snapshot.ready) return <LoadingScreen />;
  return <>{children}</>;
}
