/**
 * 本機版「API」：介面刻意同 tRPC 一樣（useQuery／useMutation／useUtils），
 * 令頁面只需要換一個 import，其餘程式碼唔需要改。
 */

import { useCallback, useState, useSyncExternalStore } from "react";
import type { JointRange, ShotRecord, TodayState } from "@shared/domain";
import {
  addShot,
  buildByDate,
  buildHistory,
  buildSummary,
  buildToday,
  getSnapshot,
  removeShot,
  saveJoints,
  subscribeStore,
  type AddShotInput,
  type JointInput,
  type StoreSnapshot,
} from "./localStore";

type QueryResult<T> = {
  data: T | undefined;
  isLoading: boolean;
  error: Error | null;
  refetch: () => void;
};

type MutationOptions<T> = {
  onSuccess?: (result: T) => void;
  onError?: (error: Error) => void;
};

export function useStoreSnapshot(): StoreSnapshot {
  return useSyncExternalStore(subscribeStore, getSnapshot, getSnapshot);
}

function useQuery<T>(select: (snapshot: StoreSnapshot) => T | undefined): QueryResult<T> {
  const snapshot = useStoreSnapshot();
  return {
    data: snapshot.ready ? select(snapshot) : undefined,
    isLoading: !snapshot.ready,
    error: null,
    refetch: () => {},
  };
}

function useMutation<I, O>(run: (input: I) => Promise<O>, options?: MutationOptions<O>) {
  const [isPending, setPending] = useState(false);
  const onSuccess = options?.onSuccess;
  const onError = options?.onError;

  const mutate = useCallback(
    (input: I, local?: MutationOptions<O>) => {
      setPending(true);
      void run(input)
        .then(result => {
          onSuccess?.(result);
          local?.onSuccess?.(result);
        })
        .catch((error: unknown) => {
          const failure = error instanceof Error ? error : new Error(String(error));
          onError?.(failure);
          local?.onError?.(failure);
        })
        .finally(() => setPending(false));
    },
    [run, onSuccess, onError],
  );

  return { mutate, isPending };
}

const noop = (..._args: unknown[]) => {};

/** 本機版冇需要 invalidate：任何寫入已經即時更新畫面。 */
const localUtils = {
  shots: {
    today: { setData: noop, invalidate: noop },
    summary: { setData: noop, invalidate: noop },
    history: { setData: noop, invalidate: noop },
    byDate: { setData: noop, invalidate: noop },
  },
  joints: {
    list: { setData: noop, invalidate: noop },
  },
};

export const trpc = {
  useUtils: () => localUtils,

  joints: {
    list: {
      useQuery: (): QueryResult<JointRange[]> =>
        useQuery(snapshot => snapshot.data?.joints ?? []),
    },
    save: {
      useMutation: (options?: MutationOptions<JointRange[]>) =>
        useMutation(saveJoints, options),
    },
  },

  shots: {
    today: {
      useQuery: (): QueryResult<TodayState> => useQuery(snapshot => buildToday(snapshot.data)),
    },
    summary: {
      useQuery: () => useQuery(snapshot => buildSummary(snapshot.data)),
    },
    history: {
      useQuery: (input: { days: number }) =>
        useQuery(snapshot => buildHistory(snapshot.data, input.days)),
    },
    byDate: {
      useQuery: (input: { date: string }, options?: { enabled?: boolean }) =>
        useQuery(snapshot =>
          options?.enabled === false ? undefined : buildByDate(snapshot.data, input.date),
        ),
    },
    add: {
      useMutation: (options?: MutationOptions<{ shot: ShotRecord; today: TodayState }>) =>
        useMutation((input: AddShotInput) => addShot(input), options),
    },
    remove: {
      useMutation: (options?: MutationOptions<TodayState>) =>
        useMutation((input: { id: number }) => removeShot(input.id), options),
    },
  },
};

export type { JointInput };
