import { clearStoredSessionToken, storeSessionToken } from "@/lib/session";
import { trpc } from "@/lib/trpc";
import type { ArcherProfile } from "@shared/domain";
import { useCallback, useMemo } from "react";

/**
 * 本應用嘅登入狀態（用戶名＋密碼，自己嘅 session）。
 * 未登入時唔會自動跳轉，由 <AuthGate> 決定顯示登入表單定係內容。
 */
export function useAuth() {
  const utils = trpc.useUtils();

  const meQuery = trpc.auth.me.useQuery(undefined, {
    retry: false,
    refetchOnWindowFocus: false,
    staleTime: 30_000,
  });

  const onAuthed = useCallback(
    ({ user, token }: { user: ArcherProfile; token: string }) => {
      storeSessionToken(token);
      utils.auth.me.setData(undefined, user);
    },
    [utils],
  );

  const loginMutation = trpc.auth.login.useMutation({ onSuccess: onAuthed });
  const registerMutation = trpc.auth.register.useMutation({ onSuccess: onAuthed });
  const logoutMutation = trpc.auth.logout.useMutation({
    onSuccess: async () => {
      clearStoredSessionToken();
      utils.auth.me.setData(undefined, null);
      await utils.invalidate();
    },
  });

  const state = useMemo(() => {
    const user: ArcherProfile | null = meQuery.data ?? null;
    return {
      user,
      isAuthenticated: Boolean(user),
      loading: meQuery.isLoading || logoutMutation.isPending,
      error: meQuery.error ?? null,
    };
  }, [meQuery.data, meQuery.error, meQuery.isLoading, logoutMutation.isPending]);

  return {
    ...state,
    login: loginMutation,
    register: registerMutation,
    logout: logoutMutation,
    refresh: () => meQuery.refetch(),
  };
}
