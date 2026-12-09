import { Button } from "@/components/ui/button";
import { tr } from "@/lib/i18n";
import { Card, CardContent } from "@/components/ui/card";
import { AlertCircle, Home } from "lucide-react";
import { useEffect } from "react";
import { useLocation } from "wouter";

// Hosting answers this path with HTTP 404 while still serving the app.
const NOT_FOUND_PATH = "/404";

// Render for unknown routes and for items the server confirmed missing (e.g. `/history/:date`).
// The redirect is irreversible: never render while loading, on other errors, or before auth resolves.
export default function NotFound() {
  const [, setLocation] = useLocation();

  useEffect(() => {
    const robots = document.createElement("meta");
    robots.name = "robots";
    robots.content = "noindex";
    document.head.appendChild(robots);

    // Full-page navigation: a client-side route change sends no request, so no 404 status.
    if (window.location.pathname.replace(/\/$/, "") !== NOT_FOUND_PATH) {
      window.location.replace(NOT_FOUND_PATH);
    }

    return () => robots.remove();
  }, []);

  const handleGoHome = () => {
    setLocation("/");
  };

  return (
    <div className="flex min-h-screen w-full items-center justify-center">
      <Card className="mx-4 w-full max-w-lg border-border/70 bg-card/70 backdrop-blur">
        <CardContent className="pb-8 pt-10 text-center">
          <div className="mb-6 flex justify-center">
            <div className="relative">
              <div className="absolute inset-0 animate-pulse rounded-full bg-fail/15" />
              <AlertCircle className="relative h-16 w-16 text-fail" />
            </div>
          </div>

          <h1 className="numeral text-5xl font-semibold text-foreground">404</h1>

          <h2 className="mt-3 text-xl font-semibold text-foreground">{tr("找不到這個頁面")}</h2>

          <p className="mt-3 leading-relaxed text-muted-foreground">
            {tr("網址可能有誤，或該頁面已被移除。")}
          </p>

          <div className="mt-8 flex justify-center">
            <Button onClick={handleGoHome} className="px-6">
              <Home className="mr-2 h-4 w-4" />
              {tr("返回今日")}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
