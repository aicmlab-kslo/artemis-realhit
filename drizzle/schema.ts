import {
  boolean,
  double,
  index,
  int,
  mysqlEnum,
  mysqlTable,
  text,
  timestamp,
  varchar,
} from "drizzle-orm/mysql-core";

/**
 * 射手帳號。
 *
 * 本應用用「用戶名＋密碼」自行註冊登入，所以 `username` / `passwordHash`
 * 係帳號嘅主體；`openId` 係平台 OAuth 留落嚟嘅欄位（本應用唔使用），
 * 保留係為咗唔破壞範本附帶嘅 helper。
 */
export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  /** 射手自訂嘅登入用戶名（不分大小寫、唯一）。 */
  username: varchar("username", { length: 64 }).unique(),
  /** scrypt 雜湊，格式：scrypt$salt$hash。唔會儲存明文密碼。 */
  passwordHash: varchar("passwordHash", { length: 255 }),
  /** 平台 OAuth 識別碼（本應用未使用，可為 null）。 */
  openId: varchar("openId", { length: 64 }).unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

/** 登入 session。token 只喺 cookie／Bearer header 出現，資料庫存雜湊以外嘅原值以便查核。 */
export const sessions = mysqlTable(
  "sessions",
  {
    id: int("id").autoincrement().primaryKey(),
    token: varchar("token", { length: 128 }).notNull().unique(),
    userId: int("userId").notNull(),
    expiresAt: timestamp("expiresAt").notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  table => [index("sessions_userId_idx").on(table.userId)],
);

/** 射手自己嘅關節點定義同可接受角度範圍。 */
export const joints = mysqlTable(
  "joints",
  {
    id: int("id").autoincrement().primaryKey(),
    userId: int("userId").notNull(),
    /** 關節名，例如「肩關節」。 */
    name: varchar("name", { length: 64 }).notNull(),
    /** 可接受角度下限（度）。 */
    minAngle: double("minAngle").notNull(),
    /** 可接受角度上限（度）。 */
    maxAngle: double("maxAngle").notNull(),
    /** 射手有冇真正設定過；false = 仲用緊註冊時嘅預設值。 */
    rangeConfigured: boolean("rangeConfigured").notNull().default(false),
    /**
     * 鏡頭偵測來源：肩／肘／腕，或者 "none"（只可以手動輸入）。
     * 用嚟將 MediaPipe 算出嘅角度自動填入對應嘅關節格。
     */
    // 存嘅係 shared/angles.ts 嘅角度代號（例如 right_shoulder_line）；
    // 「none」＝唔用鏡頭，只可以手動輸入。
    detectionKey: varchar("detectionKey", { length: 32 }).notNull().default("none"),
    sortOrder: int("sortOrder").notNull().default(0),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  table => [index("joints_userId_idx").on(table.userId)],
);

/** 一支箭。 */
export const shots = mysqlTable(
  "shots",
  {
    id: int("id").autoincrement().primaryKey(),
    userId: int("userId").notNull(),
    /** 香港時區日期 YYYY-MM-DD，用嚟做每日統計。 */
    shotDate: varchar("shotDate", { length: 10 }).notNull(),
    shotAt: timestamp("shotAt").defaultNow().notNull(),
    /** 全部關節角度都喺 range 內 = true（有效練習）。 */
    isSuccess: boolean("isSuccess").notNull(),
    /** 呢支箭點嚟：手動輸入（manual）定係鏡頭自動偵測（auto）。 */
    source: varchar("source", { length: 16 }).notNull().default("manual"),
  },
  table => [index("shots_user_date_idx").on(table.userId, table.shotDate)],
);

/** 一支箭入面每個關節點嘅讀數。 */
export const shotAngles = mysqlTable(
  "shotAngles",
  {
    id: int("id").autoincrement().primaryKey(),
    shotId: int("shotId").notNull(),
    /** 關節名嘅快照（就算之後改名／刪除都保留當時嘅紀錄）。 */
    jointName: varchar("jointName", { length: 64 }).notNull(),
    angle: double("angle").notNull(),
    /** 呢一箭當時所用嘅上下限（快照）。 */
    minAngle: double("minAngle").notNull(),
    maxAngle: double("maxAngle").notNull(),
    inRange: boolean("inRange").notNull(),
  },
  table => [index("shotAngles_shotId_idx").on(table.shotId)],
);

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;
export type Joint = typeof joints.$inferSelect;
export type Shot = typeof shots.$inferSelect;
export type ShotAngle = typeof shotAngles.$inferSelect;
export type Session = typeof sessions.$inferSelect;
