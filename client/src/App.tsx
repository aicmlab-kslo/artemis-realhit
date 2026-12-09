import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import About from "@/pages/About";
import DayDetail from "@/pages/DayDetail";
import HistoryPage from "@/pages/History";
import Login from "@/pages/Login";
import NotFound from "@/pages/NotFound";
import SettingsPage from "@/pages/Settings";
import Today from "@/pages/Today";
import { tr, useI18n } from "@/lib/i18n";
import { appTitle, htmlLang } from "@shared/i18n";
import { Button } from "@/components/ui/button";
import { CameraRecordingProvider, useCameraRecordingStore } from "@/contexts/CameraRecordingContext";
import { Download, Loader2, Trash2 } from "lucide-react";
import { useEffect } from "react";
import { Route, Router as WouterRouter, Switch, useLocation } from "wouter";
import { toast } from "sonner";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";

const RECORDING_MESSAGES = {
  unsupported: "此瀏覽器不支援錄影。",
  notReady: "鏡頭未準備好，請先開啟鏡頭。",
  failed: "錄影失敗，請重試。",
  limit: "已達錄影上限，請下載影片。",
  alreadyPending: "請先下載或清除上一段影片。",
  download: "影片下載失敗，請重試。",
} as const;

function SavedRecordingControls() {
  const [location] = useLocation();
  const recorder = useCameraRecordingStore();
  useEffect(() => {
    if (!recorder.issue) return;
    const message = tr(RECORDING_MESSAGES[recorder.issue]);
    if (recorder.issue === "limit" || recorder.issue === "alreadyPending") toast.info(message);
    else toast.error(message);
  }, [recorder.issue]);
  if (location === "/" || (!recorder.clip && !recorder.stopping)) return null;
  return (
    <div className="hide-in-focus fixed bottom-20 right-3 z-40 flex max-w-[calc(100%-1.5rem)] items-center gap-2 rounded-xl border border-border bg-card p-2 shadow-lg sm:bottom-4" role="status">
      {recorder.stopping ? (
        <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Loader2 className="h-3.5 w-3.5 animate-spin" />{tr("正在完成錄影…")}
        </span>
      ) : (
        <Button type="button" size="sm" variant="outline" onClick={recorder.download}>
          <Download className="mr-1.5 h-3.5 w-3.5" />{tr("下載影片")}
        </Button>
      )}
      <Button type="button" size="icon" variant="ghost" aria-label={tr("清除影片")} onClick={recorder.clear} className="h-9 w-9">
        <Trash2 className="h-3.5 w-3.5" />
      </Button>
    </div>
  );
}

/** 語言與分頁標題：跟隨目前路由，設定頁以外的頁面用同一個標題。 */
function DocumentMeta() {
  const { lang } = useI18n();
  const [location] = useLocation();

  useEffect(() => {
    document.documentElement.lang = htmlLang(lang);
    document.title = location.startsWith("/about") ? tr("關於 Artemis: RealHit") : appTitle(lang);
  }, [lang, location]);

  return null;
}

function Router() {

  // 全部路由都無條件註冊；登入與否由頁面入面嘅 <AuthGate> 處理，
  // 唔會因為 auth 仲載緊而跌入 404 分支。
  // GitHub Pages 之類嘅子路徑：wouter 要用同一個 base，否則所有路由都對唔上。
  const base = import.meta.env.BASE_URL.replace(/\/$/, "");

  return (
    <WouterRouter base={base || undefined}>
      <DocumentMeta />
      <CameraRecordingProvider>
      <Switch>
      <Route path={"/login"} component={Login} />
      <Route path={"/404"} component={NotFound} />
      <Route path={"/settings"} component={SettingsPage} />
      <Route path={"/history"} component={HistoryPage} />
      <Route path={"/history/:date"} component={DayDetail} />
      <Route path={"/about"} component={About} />
      <Route path={"/"} component={Today} />
      {/* Final fallback route */}
        <Route component={NotFound} />
      </Switch>
      <SavedRecordingControls />
      </CameraRecordingProvider>
    </WouterRouter>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider defaultTheme="dark">
        <TooltipProvider>
          <Toaster />
          <Router />
        </TooltipProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
