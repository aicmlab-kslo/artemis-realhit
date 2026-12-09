import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { errorMessage } from "@/lib/errors";
import { tr } from "@/lib/i18n";
import { LangSwitch } from "./LangSwitch";
import { cn } from "@/lib/utils";
import { Loader2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { useLocation } from "wouter";
import { LogoMark } from "./Wordmark";

type Mode = "login" | "register";

export function LoginPanel() {
  const [mode, setMode] = useState<Mode>("login");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");

  const { login, register } = useAuth();
  const [, navigate] = useLocation();
  const pending = login.isPending || register.isPending;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (pending) return;

    if (username.trim().length === 0 || password.length === 0) {
      toast.error(tr("請填寫用戶名與密碼。"));
      return;
    }
    if (mode === "register" && password !== confirm) {
      toast.error(tr("兩次輸入的密碼不一致。"));
      return;
    }

    const mutation = mode === "login" ? login : register;
    mutation.mutate(
      { username: username.trim(), password },
      {
        onSuccess: () => {
          toast.success(mode === "login" ? tr("歡迎回來。") : tr("帳號已建立，開始練習。"),);
          navigate("/");
        },
        onError: error => toast.error(errorMessage(error)),
      },
    );
  };

  return (
    <div className="flex min-h-[80vh] items-center justify-center py-6">
      <div className="w-full max-w-md">
        <div className="mb-4 flex justify-end">
          <LangSwitch />
        </div>

        <div className="mb-6 flex items-center gap-3">
          <LogoMark className="h-10 w-10" />
          <div>
            <h1 className="text-xl font-bold tracking-wide text-foreground">
              Artemis: RealHit
            </h1>
            <p className="text-sm text-muted-foreground">
              {tr("有效練習記錄")}｜{tr("開啟鏡頭即可自動判斷每一支箭是否有效練習。")}
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-border/70 bg-card/60 p-6 shadow-[0_24px_60px_-40px_oklch(0_0_0_/_0.9)] backdrop-blur">
          <div className="mb-5 grid grid-cols-2 gap-1 rounded-full border border-border/70 bg-background/60 p-1">
            {(
              [
                { value: "login", label: tr("登入") },
                { value: "register", label: tr("註冊") },
              ] as const
            ).map(item => (
              <button
                key={item.value}
                type="button"
                onClick={() => setMode(item.value)}
                className={cn(
                  "rounded-full py-2 text-sm font-medium transition-colors",
                  mode === item.value
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {item.label}
              </button>
            ))}
          </div>

          <form className="space-y-4" onSubmit={submit}>
            <div className="space-y-2">
              <label htmlFor="username" className="text-sm font-medium">
                {tr("用戶名")}
              </label>
              <Input
                id="username"
                name="username"
                autoComplete="username"
                autoCapitalize="none"
                value={username}
                onChange={event => setUsername(event.target.value)}
                placeholder={tr("例如：ming")}
                maxLength={20}
              />
            </div>

            <div className="space-y-2">
              <label htmlFor="password" className="text-sm font-medium">
                {tr("密碼")}
              </label>
              <Input
                id="password"
                name="password"
                type="password"
                autoComplete={mode === "login" ? "current-password" : "new-password"}
                value={password}
                onChange={event => setPassword(event.target.value)}
                placeholder={tr("最少 6 個字元")}
                maxLength={72}
              />
            </div>

            {mode === "register" && (
              <div className="space-y-2">
                <label htmlFor="confirm" className="text-sm font-medium">
                  {tr("再次輸入密碼")}
                </label>
                <Input
                  id="confirm"
                  name="confirm"
                  type="password"
                  autoComplete="new-password"
                  value={confirm}
                  onChange={event => setConfirm(event.target.value)}
                  maxLength={72}
                />
              </div>
            )}

            <Button type="submit" size="lg" className="w-full" disabled={pending}>
              {pending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {mode === "login" ? tr("登入") : tr("建立帳號")}
            </Button>
          </form>

          <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
            {tr(
              "用戶名 2–20 個字元（中英文、數字、底線），密碼最少 6 個字元。紀錄只屬於你自己的帳號，明天或換一部裝置登入都查看得到。",
            )}
          </p>
        </div>
      </div>
    </div>
  );
}
