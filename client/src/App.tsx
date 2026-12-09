import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import DayDetail from "@/pages/DayDetail";
import HistoryPage from "@/pages/History";
import Login from "@/pages/Login";
import NotFound from "@/pages/NotFound";
import SettingsPage from "@/pages/Settings";
import Today from "@/pages/Today";
import { useI18n } from "@/lib/i18n";
import { useEffect } from "react";
import { Route, Router as WouterRouter, Switch } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";

function Router() {
  // 訂閱介面語言：切換時整個路由樹重新繪製（連頁面內容一齊轉）。
  const { lang } = useI18n();

  useEffect(() => {
    document.documentElement.lang = lang === "en" ? "en" : "zh-Hant";
    document.title = lang === "en" ? "Artemis: RealHit · Effective practice log" : "Artemis: RealHit · 有效練習記錄";
  }, [lang]);

  // 全部路由都無條件註冊；登入與否由頁面入面嘅 <AuthGate> 處理，
  // 唔會因為 auth 仲載緊而跌入 404 分支。
  // GitHub Pages 之類嘅子路徑：wouter 要用同一個 base，否則所有路由都對唔上。
  const base = import.meta.env.BASE_URL.replace(/\/$/, "");

  return (
    <WouterRouter base={base || undefined}>
      <Switch>
      <Route path={"/login"} component={Login} />
      <Route path={"/404"} component={NotFound} />
      <Route path={"/settings"} component={SettingsPage} />
      <Route path={"/history"} component={HistoryPage} />
      <Route path={"/history/:date"} component={DayDetail} />
      <Route path={"/"} component={Today} />
      {/* Final fallback route */}
        <Route component={NotFound} />
      </Switch>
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
