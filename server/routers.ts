import { ANGLE_ID_LIST, angleLabel } from "@shared/angles";
import { SESSION_COOKIE_NAME, SESSION_TTL_MS } from "@shared/const";
import {
  addDays,
  formatDateLabel,
  hkDateString,
  isValidDateString,
  lastNDates,
  monthLabel,
  monthStart,
} from "@shared/date";
import { isAngleInRange, isShotSuccessful } from "@shared/shot";
import type {
  AddShotResult,
  ArcherProfile,
  DayTotals,
  HistoryState,
  JointRange,
  SummaryState,
  TodayState,
} from "@shared/domain";
import { TRPCError } from "@trpc/server";
import { z } from "zod";
import type { TrpcContext } from "./_core/context";
import { getSessionCookieOptions } from "./_core/cookies";
import {
  hashPassword,
  readSessionToken,
  startSession,
  verifyPassword,
} from "./_core/localAuth";
import { systemRouter } from "./_core/systemRouter";
import { protectedProcedure, publicProcedure, router } from "./_core/trpc";
import * as db from "./db";

/* ------------------------------------------------------------------ */
/* 共用工具                                                            */
/* ------------------------------------------------------------------ */

function toProfile(user: { id: number; username: string | null } | null): ArcherProfile | null {
  if (!user) return null;
  return { id: user.id, username: user.username ?? "" };
}

function emptyDay(date: string): DayTotals {
  return { date, total: 0, success: 0, fail: 0, successRate: 0 };
}

const DUPLICATE_USERNAME_MESSAGE = "呢個用戶名已經有人用，請改另一個。";

/** MySQL 重複鍵（用戶名撞名）錯誤，兩個請求同時註冊時會出現。 */
function isDuplicateKeyError(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;
  const candidate = error as { code?: unknown; errno?: unknown };
  return candidate.code === "ER_DUP_ENTRY" || candidate.errno === 1062;
}

const usernameSchema = z
  .string()
  .trim()
  .min(2, "用戶名最少 2 個字。")
  .max(20, "用戶名最多 20 個字。")
  .regex(/^[\p{L}\p{N}_]+$/u, "用戶名只可以用中英文、數字同底線。");

const passwordSchema = z
  .string()
  .min(6, "密碼最少 6 個位。")
  .max(72, "密碼最多 72 個位。");

const jointInputSchema = z.object({
  /** 量度邊個 MediaPipe 角度 — 只可以喺 shared/angles.ts 目錄入面揀。 */
  angleId: z.enum(ANGLE_ID_LIST),
  minAngle: z.number().min(-360, "角度超出可輸入範圍。").max(720, "角度超出可輸入範圍。"),
  maxAngle: z.number().min(-360, "角度超出可輸入範圍。").max(720, "角度超出可輸入範圍。"),
});

/** 寫入 session cookie，並回傳 token 畀前端鏡像到 localStorage。 */
async function issueSession(ctx: TrpcContext, userId: number): Promise<string> {
  const { token } = await startSession(userId);
  ctx.res.cookie(SESSION_COOKIE_NAME, token, {
    ...getSessionCookieOptions(ctx.req),
    maxAge: SESSION_TTL_MS,
  });
  return token;
}

/** 今日計數器嘅完整狀態。 */
async function buildTodayState(userId: number, date = hkDateString()): Promise<TodayState> {
  const [totals, shotList, jointList, lastShot] = await Promise.all([
    db.getDayTotals(userId, date),
    db.listShotsForDate(userId, date),
    db.listJoints(userId),
    db.getLatestShot(userId),
  ]);

  return {
    date,
    dateLabel: formatDateLabel(date),
    totals,
    shots: shotList,
    lastShot,
    hasUnconfiguredJoints: jointList.some(joint => !joint.rangeConfigured),
  };
}

/** 今日＋本月嘅總數，用嚟顯示「今日射咗幾多支有效箭／今個月總共幾多支」。 */
async function buildSummaryState(userId: number, date = hkDateString()): Promise<SummaryState> {
  const from = monthStart(date);
  const [today, month] = await Promise.all([
    db.getDayTotals(userId, date),
    db.getRangeTotals(userId, from, date),
  ]);

  return {
    today: {
      label: `今日 · ${formatDateLabel(date)}`,
      from: date,
      to: date,
      totals: today,
    },
    month: {
      label: `本月 · ${monthLabel(date)}`,
      from,
      to: date,
      totals: month,
    },
  };
}

/* ------------------------------------------------------------------ */
/* Router                                                              */
/* ------------------------------------------------------------------ */

export const appRouter = router({
  system: systemRouter,

  auth: router({
    /** 現時登入嘅射手（未登入 = null）。 */
    me: publicProcedure.query(({ ctx }): ArcherProfile | null => toProfile(ctx.user)),

    register: publicProcedure
      .input(z.object({ username: usernameSchema, password: passwordSchema }))
      .mutation(async ({ ctx, input }): Promise<{ user: ArcherProfile; token: string }> => {
        const existing = await db.getUserByUsername(input.username);
        if (existing) {
          throw new TRPCError({ code: "CONFLICT", message: DUPLICATE_USERNAME_MESSAGE });
        }

        // 建立帳號同預設關節點係同一個 transaction；
        // 同時有兩個請求撞同一個名，都會轉成 CONFLICT 而唔係 500。
        let created: Awaited<ReturnType<typeof db.registerArcher>>;
        try {
          created = await db.registerArcher(input.username, hashPassword(input.password));
        } catch (error) {
          if (isDuplicateKeyError(error)) {
            throw new TRPCError({ code: "CONFLICT", message: DUPLICATE_USERNAME_MESSAGE });
          }
          throw error;
        }

        const token = await issueSession(ctx, created.id);
        return { user: toProfile(created)!, token };
      }),

    login: publicProcedure
      .input(z.object({ username: z.string().trim().min(1, "請輸入用戶名。"), password: z.string().min(1, "請輸入密碼。") }))
      .mutation(async ({ ctx, input }): Promise<{ user: ArcherProfile; token: string }> => {
        const user = await db.getUserByUsername(input.username);
        if (!user || !verifyPassword(input.password, user.passwordHash)) {
          throw new TRPCError({
            code: "UNAUTHORIZED",
            message: "用戶名或密碼不正確。",
          });
        }

        await db.touchSignIn(user.id);
        const token = await issueSession(ctx, user.id);
        return { user: toProfile(user)!, token };
      }),

    logout: publicProcedure.mutation(async ({ ctx }) => {
      const token = readSessionToken(ctx.req);
      if (token) await db.deleteSession(token);
      ctx.res.clearCookie(SESSION_COOKIE_NAME, {
        ...getSessionCookieOptions(ctx.req),
        maxAge: -1,
      });
      return { success: true } as const;
    }),
  }),

  joints: router({
    /** 射手所有關節點同佢嘅 range。 */
    list: protectedProcedure.query(({ ctx }): Promise<JointRange[]> => db.listJoints(ctx.user.id)),

    /** 一次過儲存整份清單（增／刪／改 range／改角度）。 */
    save: protectedProcedure
      .input(
        z.object({
          joints: z
            .array(jointInputSchema)
            .min(1, "最少要有一個關節角度。")
            .max(12, "最多 12 個關節角度。"),
        }),
      )
      .mutation(async ({ ctx, input }): Promise<JointRange[]> => {
        const seen = new Set<string>();
        for (const joint of input.joints) {
          const label = angleLabel(joint.angleId);
          if (joint.minAngle >= joint.maxAngle) {
            throw new TRPCError({
              code: "BAD_REQUEST",
              message: `「${label}」嘅下限角度要細過上限角度。`,
            });
          }
          if (seen.has(joint.angleId)) {
            throw new TRPCError({
              code: "BAD_REQUEST",
              message: `「${label}」重複咗，同一個角度只可以揀一次。`,
            });
          }
          seen.add(joint.angleId);
        }

        // 名一律由目錄帶出，唔可以由前端自訂。
        await db.replaceJoints(
          ctx.user.id,
          input.joints.map(joint => ({
            name: angleLabel(joint.angleId),
            angleId: joint.angleId,
            minAngle: joint.minAngle,
            maxAngle: joint.maxAngle,
          })),
        );
        return db.listJoints(ctx.user.id);
      }),
  }),

  shots: router({
    /** 今日：總數、有效練習、fail、逐支箭。 */
    today: protectedProcedure.query(({ ctx }): Promise<TodayState> => buildTodayState(ctx.user.id)),
    /** 今日＋本月嘅總數。 */
    summary: protectedProcedure.query(({ ctx }): Promise<SummaryState> =>
      buildSummaryState(ctx.user.id),
    ),

    /** 記低一支箭。伺服器用射手現時嘅 range 重新判斷，唔信前端。 */
    add: protectedProcedure
      .input(
        z.object({
          angles: z
            .array(
              z.object({
                jointId: z.number().int(),
                angle: z.number().min(-360, "角度超出可輸入範圍。").max(360, "角度超出可輸入範圍。"),
              }),
            )
            .min(1, "請輸入關節角度。")
            .max(12),
          /** 呢支箭點嚟：手動輸入，定係鏡頭自動偵測。 */
          source: z.enum(["manual", "auto"]).default("manual"),
        }),
      )
      .mutation(async ({ ctx, input }): Promise<AddShotResult> => {
        const jointList = await db.listJoints(ctx.user.id);
        if (jointList.length === 0) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "請先去「設定」加入關節角度。" });
        }

        const provided = new Map(input.angles.map(item => [item.jointId, item.angle]));
        // 手動輸入：要填齊所有關節，唔好漏。
        // 鏡頭自動判斷：半身取景之類會睇唔到部分關節（例如髖關節），
        // 量唔到嘅關節唔會計入判斷，所以只要求至少量到一個。
        if (input.source === "manual") {
          const missing = jointList.filter(joint => !provided.has(joint.id));
          if (missing.length > 0) {
            throw new TRPCError({
              code: "BAD_REQUEST",
              message: `請輸入埋：${missing.map(joint => joint.name).join("、")}`,
            });
          }
        }
        const resolved = jointList
          .filter(joint => provided.has(joint.id))
          .map(joint => {
            const angle = provided.get(joint.id)!;
            return {
              jointName: joint.name,
              angle,
              minAngle: joint.minAngle,
              maxAngle: joint.maxAngle,
              inRange: isAngleInRange(angle, joint.minAngle, joint.maxAngle),
            };
          });
        if (resolved.length === 0) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "鏡頭未量到任何關節角度，試下調整鏡頭位置。",
          });
        }
        // 全部關節都喺 range 內 = 有效練習；有任何一個 out of range = fail。
        const isSuccess = isShotSuccessful(resolved);

        const date = hkDateString();
        const shotId = await db.createShot(ctx.user.id, date, isSuccess, resolved, input.source);
        const shot = await db.getShotById(ctx.user.id, shotId);
        if (!shot) {
          throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "寫入紀錄失敗，請再試一次。" });
        }

        return { shot, today: await buildTodayState(ctx.user.id, date) };
      }),

    /** 某一日嘅紀錄。 */
    byDate: protectedProcedure
      .input(
        z.object({
          date: z.string().refine(isValidDateString, "沒有這一天，請檢查日期。"),
        }),
      )
      .query(
        async ({ ctx, input }): Promise<{ date: string; dateLabel: string; totals: DayTotals; shots: Awaited<ReturnType<typeof db.listShotsForDate>> }> => {
          const [totals, shotList] = await Promise.all([
            db.getDayTotals(ctx.user.id, input.date),
            db.listShotsForDate(ctx.user.id, input.date),
          ]);
          return {
            date: input.date,
            dateLabel: formatDateLabel(input.date),
            totals,
            shots: shotList,
          };
        },
      ),

    /** 過去 N 日嘅逐日統計。 */
    history: protectedProcedure
      .input(z.object({ days: z.number().int().min(1).max(365) }))
      .query(async ({ ctx, input }): Promise<HistoryState> => {
        const to = hkDateString();
        const from = addDays(to, -(input.days - 1));

        const [rows, jointOutOfRange, firstPracticeDate] = await Promise.all([
          db.getDailyTotals(ctx.user.id, from, to),
          db.getJointOutOfRangeCounts(ctx.user.id, from, to),
          db.getFirstShotDate(ctx.user.id),
        ]);

        const byDate = new Map(rows.map(row => [row.date, row]));
        const days = lastNDates(input.days, to).map(date => byDate.get(date) ?? emptyDay(date));

        const total = days.reduce((sum, day) => sum + day.total, 0);
        const success = days.reduce((sum, day) => sum + day.success, 0);

        return {
          from,
          to,
          days,
          totals: {
            date: `${from}~${to}`,
            total,
            success,
            fail: total - success,
            successRate: total > 0 ? success / total : 0,
          },
          jointOutOfRange,
          firstPracticeDate,
        };
      }),

    /** 刪除一支入錯咗嘅箭。 */
    remove: protectedProcedure
      .input(z.object({ id: z.number().int() }))
      .mutation(async ({ ctx, input }): Promise<TodayState> => {
        const deleted = await db.deleteShot(ctx.user.id, input.id);
        if (!deleted) {
          throw new TRPCError({ code: "NOT_FOUND", message: "找不到這支箭。" });
        }
        return buildTodayState(ctx.user.id);
      }),
  }),
});

export type AppRouter = typeof appRouter;
