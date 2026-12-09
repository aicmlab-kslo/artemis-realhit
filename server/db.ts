import { and, asc, desc, eq, gt, gte, inArray, lte, lt, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import type { AngleId } from "@shared/angles";
import {
  parseStoredAngleId,
  type DayTotals,
  type JointRange,
  type ShotAngleDetail,
  type ShotRecord,
  type ShotSource,
} from "@shared/domain";
import {
  InsertUser,
  Joint,
  ShotAngle,
  joints,
  sessions,
  shotAngles,
  shots,
  users,
} from "../drizzle/schema";
import { ENV } from "./_core/env";

let _db: ReturnType<typeof drizzle> | null = null;

// Lazily create the drizzle instance so local tooling can run without a DB.
export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = drizzle(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

async function requireDb() {
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  return db;
}

/* ------------------------------------------------------------------ */
/* 帳號                                                                */
/* ------------------------------------------------------------------ */

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) {
    throw new Error("User openId is required for upsert");
  }

  const db = await requireDb();

  try {
    const values: InsertUser = {
      openId: user.openId,
    };
    const updateSet: Record<string, unknown> = {};

    const textFields = ["name", "email", "loginMethod"] as const;
    type TextField = (typeof textFields)[number];

    const assignNullable = (field: TextField) => {
      const value = user[field];
      if (value === undefined) return;
      const normalized = value ?? null;
      values[field] = normalized;
      updateSet[field] = normalized;
    };

    textFields.forEach(assignNullable);

    if (user.lastSignedIn !== undefined) {
      values.lastSignedIn = user.lastSignedIn;
      updateSet.lastSignedIn = user.lastSignedIn;
    }
    if (user.role !== undefined) {
      values.role = user.role;
      updateSet.role = user.role;
    } else if (user.openId === ENV.ownerOpenId) {
      values.role = "admin";
      updateSet.role = "admin";
    }

    if (!values.lastSignedIn) {
      values.lastSignedIn = new Date();
    }

    if (Object.keys(updateSet).length === 0) {
      updateSet.lastSignedIn = new Date();
    }

    await db.insert(users).values(values).onDuplicateKeyUpdate({
      set: updateSet,
    });
  } catch (error) {
    console.error("[Database] Failed to upsert user:", error);
    throw error;
  }
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

/** 用用戶名搵射手。MySQL 預設排序規則唔分大小寫，所以「Ming」同「ming」係同一個帳號。 */
export async function getUserByUsername(username: string) {
  const db = await requireDb();
  const result = await db.select().from(users).where(eq(users.username, username)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

export async function getUserById(id: number) {
  const db = await requireDb();
  const result = await db.select().from(users).where(eq(users.id, id)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

/** 新帳號嘅預設關節點（未設定 range 之前暫用 0–180°）。 */
function defaultJointRows(userId: number) {
  return DEFAULT_JOINT_NAMES.map((name, index) => ({
    userId,
    name,
    minAngle: 0,
    maxAngle: 180,
    rangeConfigured: false,
    // 預設關節唔接鏡頭：射手要自己喺設定頁揀用邊個角度，唔會幫佢猜左右手。
    detectionKey: "none",
    sortOrder: index,
  }));
}

/**
 * 建立帳號，同時放入預設關節點 — 兩件事同一個 transaction，
 * 唔會出現「有帳號但一個關節都冇」嘅中間狀態。
 * 用戶名撞名會由 DB unique index 擲 ER_DUP_ENTRY，交由呼叫端轉成 CONFLICT。
 */
export async function registerArcher(username: string, passwordHash: string) {
  const db = await requireDb();
  return db.transaction(async tx => {
    await tx.insert(users).values({
      username,
      passwordHash,
      loginMethod: "password",
      name: username,
      lastSignedIn: new Date(),
    });
    const [row] = await tx.select().from(users).where(eq(users.username, username)).limit(1);
    if (!row) throw new Error("建立帳號失敗");
    await tx.insert(joints).values(defaultJointRows(row.id));
    return row;
  });
}

export async function touchSignIn(userId: number): Promise<void> {
  const db = await requireDb();
  await db.update(users).set({ lastSignedIn: new Date() }).where(eq(users.id, userId));
}

/* ------------------------------------------------------------------ */
/* Session                                                            */
/* ------------------------------------------------------------------ */

export async function createSession(
  userId: number,
  token: string,
  expiresAt: Date,
): Promise<void> {
  const db = await requireDb();
  await db.insert(sessions).values({ userId, token, expiresAt });
}

export async function getUserBySessionToken(token: string) {
  const db = await requireDb();
  const rows = await db
    .select({ user: users })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .where(and(eq(sessions.token, token), gt(sessions.expiresAt, new Date())))
    .limit(1);
  return rows.length > 0 ? rows[0].user : undefined;
}

export async function deleteSession(token: string): Promise<void> {
  const db = await requireDb();
  await db.delete(sessions).where(eq(sessions.token, token));
}

export async function deleteExpiredSessions(): Promise<void> {
  const db = await getDb();
  if (!db) return;
  await db.delete(sessions).where(lt(sessions.expiresAt, new Date()));
}

/* ------------------------------------------------------------------ */
/* 關節 range                                                          */
/* ------------------------------------------------------------------ */

const DEFAULT_JOINT_NAMES = ["肩關節", "肘關節", "腕關節"];

/** 註冊時建立三個常見關節點，範圍留白（0–180）等射手自己設定。 */
export async function seedDefaultJoints(userId: number): Promise<void> {
  const db = await requireDb();
  await db.insert(joints).values(defaultJointRows(userId));
}

export async function listJoints(userId: number): Promise<JointRange[]> {
  const db = await requireDb();
  const rows: Joint[] = await db
    .select()
    .from(joints)
    .where(eq(joints.userId, userId))
    .orderBy(asc(joints.sortOrder), asc(joints.id));
  return rows.map(toJointRange);
}

function toJointRange(row: Joint): JointRange {
  return {
    id: row.id,
    name: row.name,
    minAngle: Number(row.minAngle),
    maxAngle: Number(row.maxAngle),
    rangeConfigured: row.rangeConfigured,
    angleId: parseStoredAngleId(row.detectionKey),
  };
}

export type JointInput = {
  /** 顯示名（由 shared/angles.ts 目錄帶出嚟，唔畀射手自己打）。 */
  name: string;
  /** 量度邊個 MediaPipe 角度。 */
  angleId: AngleId;
  minAngle: number;
  maxAngle: number;
};

/** 用一份新清單取代射手所有關節設定（一次過儲存增／刪／改）。 */
export async function replaceJoints(userId: number, items: JointInput[]): Promise<void> {
  const db = await requireDb();
  await db.transaction(async tx => {
    await tx.delete(joints).where(eq(joints.userId, userId));
    if (items.length > 0) {
      await tx.insert(joints).values(
        items.map((item, index) => ({
          userId,
          name: item.name,
          minAngle: item.minAngle,
          maxAngle: item.maxAngle,
          rangeConfigured: true,
          detectionKey: item.angleId,
          sortOrder: index,
        })),
      );
    }
  });
}

/* ------------------------------------------------------------------ */
/* 箭                                                                  */
/* ------------------------------------------------------------------ */

export type NewShotAngle = {
  jointName: string;
  angle: number;
  minAngle: number;
  maxAngle: number;
  inRange: boolean;
};

/** 寫入一支箭同佢所有關節讀數，回傳新箭嘅 id。 */
export async function createShot(
  userId: number,
  shotDate: string,
  isSuccess: boolean,
  angles: NewShotAngle[],
  source: ShotSource = "manual",
): Promise<number> {
  const db = await requireDb();
  return db.transaction(async tx => {
    const [header] = await tx
      .insert(shots)
      .values({ userId, shotDate, isSuccess, source, shotAt: new Date() });
    const shotId = Number(header.insertId);
    await tx.insert(shotAngles).values(
      angles.map(angle => ({
        shotId,
        jointName: angle.jointName,
        angle: angle.angle,
        minAngle: angle.minAngle,
        maxAngle: angle.maxAngle,
        inRange: angle.inRange,
      })),
    );
    return shotId;
  });
}

function toAngleDetail(row: ShotAngle): ShotAngleDetail {
  return {
    jointName: row.jointName,
    angle: Number(row.angle),
    minAngle: Number(row.minAngle),
    maxAngle: Number(row.maxAngle),
    inRange: row.inRange,
  };
}

/** DB 存字串，讀返嚟一律收窄成 "manual" | "auto"。 */
function parseShotSource(value: string | null | undefined): ShotSource {
  return value === "auto" ? "auto" : "manual";
}

async function attachAngles(
  rows: { id: number; shotAt: Date; isSuccess: boolean; source: string }[],
): Promise<ShotRecord[]> {
  if (rows.length === 0) return [];
  const db = await requireDb();
  const angleRows: ShotAngle[] = await db
    .select()
    .from(shotAngles)
    .where(inArray(shotAngles.shotId, rows.map(row => row.id)))
    .orderBy(asc(shotAngles.id));

  const grouped = new Map<number, ShotAngleDetail[]>();
  for (const angle of angleRows) {
    const list = grouped.get(angle.shotId) ?? [];
    list.push(toAngleDetail(angle));
    grouped.set(angle.shotId, list);
  }

  return rows.map(row => ({
    id: row.id,
    shotAt: row.shotAt.toISOString(),
    isSuccess: row.isSuccess,
    source: parseShotSource(row.source),
    angles: grouped.get(row.id) ?? [],
  }));
}

/** 某一日嘅所有箭（順序：先入先出）。 */
export async function listShotsForDate(userId: number, date: string): Promise<ShotRecord[]> {
  const db = await requireDb();
  const rows = await db
    .select({
      id: shots.id,
      shotAt: shots.shotAt,
      isSuccess: shots.isSuccess,
      source: shots.source,
    })
    .from(shots)
    .where(and(eq(shots.userId, userId), eq(shots.shotDate, date)))
    .orderBy(asc(shots.id));
  return attachAngles(rows);
}

/** 射手最新一支箭（唔限日期），用嚟帶入下一次輸入。 */
export async function getLatestShot(userId: number): Promise<ShotRecord | null> {
  const db = await requireDb();
  const rows = await db
    .select({
      id: shots.id,
      shotAt: shots.shotAt,
      isSuccess: shots.isSuccess,
      source: shots.source,
    })
    .from(shots)
    .where(eq(shots.userId, userId))
    .orderBy(desc(shots.id))
    .limit(1);
  const [record] = await attachAngles(rows);
  return record ?? null;
}

export async function getShotById(userId: number, shotId: number): Promise<ShotRecord | null> {
  const db = await requireDb();
  const rows = await db
    .select({
      id: shots.id,
      shotAt: shots.shotAt,
      isSuccess: shots.isSuccess,
      source: shots.source,
    })
    .from(shots)
    .where(and(eq(shots.userId, userId), eq(shots.id, shotId)))
    .limit(1);
  const [record] = await attachAngles(rows);
  return record ?? null;
}

export async function deleteShot(userId: number, shotId: number): Promise<boolean> {
  const db = await requireDb();
  const existing = await db
    .select({ id: shots.id })
    .from(shots)
    .where(and(eq(shots.userId, userId), eq(shots.id, shotId)))
    .limit(1);
  if (existing.length === 0) return false;

  await db.transaction(async tx => {
    await tx.delete(shotAngles).where(eq(shotAngles.shotId, shotId));
    await tx.delete(shots).where(and(eq(shots.userId, userId), eq(shots.id, shotId)));
  });
  return true;
}

/* ------------------------------------------------------------------ */
/* 統計                                                                */
/* ------------------------------------------------------------------ */

function emptyDay(date: string): DayTotals {
  return { date, total: 0, success: 0, fail: 0, successRate: 0 };
}

/** 日期範圍內逐日統計（只包含有紀錄嘅日子）。 */
export async function getDailyTotals(
  userId: number,
  fromDate: string,
  toDate: string,
): Promise<DayTotals[]> {
  const db = await requireDb();
  const rows = await db
    .select({
      date: shots.shotDate,
      total: sql<number>`count(*)`,
      success: sql<number>`sum(case when ${shots.isSuccess} = 1 then 1 else 0 end)`,
    })
    .from(shots)
    .where(
      and(
        eq(shots.userId, userId),
        gte(shots.shotDate, fromDate),
        lte(shots.shotDate, toDate),
      ),
    )
    .groupBy(shots.shotDate)
    .orderBy(asc(shots.shotDate));

  return rows.map(row => {
    const total = Number(row.total);
    const success = Number(row.success ?? 0);
    return {
      date: row.date,
      total,
      success,
      fail: total - success,
      successRate: total > 0 ? success / total : 0,
    };
  });
}

/** 某一日嘅統計（冇紀錄時回傳全 0）。 */
export async function getDayTotals(userId: number, date: string): Promise<DayTotals> {
  const [row] = await getDailyTotals(userId, date, date);
  return row ?? emptyDay(date);
}

/** 一段日期範圍嘅總數（唔分日），用嚟做「本月／今年射咗幾多支」。 */
export async function getRangeTotals(
  userId: number,
  fromDate: string,
  toDate: string,
): Promise<DayTotals> {
  const db = await requireDb();
  const [row] = await db
    .select({
      total: sql<number>`count(*)`,
      success: sql<number>`sum(case when ${shots.isSuccess} = 1 then 1 else 0 end)`,
    })
    .from(shots)
    .where(
      and(
        eq(shots.userId, userId),
        gte(shots.shotDate, fromDate),
        lte(shots.shotDate, toDate),
      ),
    );

  const total = Number(row?.total ?? 0);
  const success = Number(row?.success ?? 0);
  return {
    date: fromDate === toDate ? fromDate : `${fromDate}~${toDate}`,
    total,
    success,
    fail: total - success,
    successRate: total > 0 ? success / total : 0,
  };
}

/** 日期範圍內，各關節點 out of range 嘅次數（由多到少）。 */
export async function getJointOutOfRangeCounts(
  userId: number,
  fromDate: string,
  toDate: string,
): Promise<{ jointName: string; count: number }[]> {
  const db = await requireDb();
  const rows = await db
    .select({
      jointName: shotAngles.jointName,
      count: sql<number>`count(*)`,
    })
    .from(shotAngles)
    .innerJoin(shots, eq(shotAngles.shotId, shots.id))
    .where(
      and(
        eq(shots.userId, userId),
        gte(shots.shotDate, fromDate),
        lte(shots.shotDate, toDate),
        eq(shotAngles.inRange, false),
      ),
    )
    .groupBy(shotAngles.jointName)
    .orderBy(desc(sql`count(*)`));

  return rows.map(row => ({ jointName: row.jointName, count: Number(row.count) }));
}

/** 射手最早有紀錄嘅日期（未射過 = null）。 */
export async function getFirstShotDate(userId: number): Promise<string | null> {
  const db = await requireDb();
  const rows = await db
    .select({ shotDate: shots.shotDate })
    .from(shots)
    .where(eq(shots.userId, userId))
    .orderBy(asc(shots.shotDate))
    .limit(1);
  return rows.length > 0 ? rows[0].shotDate : null;
}
