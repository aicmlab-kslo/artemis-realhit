/**
 * 本機資料層：所有紀錄都存在用戶自己部機（IndexedDB），冇伺服器、冇帳號。
 *
 * 一部裝置可以有多個「本機使用者」，各自有自己嘅關節 range 同箭數紀錄。
 * 資料形狀同 `shared/domain.ts` 完全一致，所以畫面其餘部分唔需要改。
 */

import { angleLabel, type AngleId } from "@shared/angles";
import {
  addDays,
  formatDateLabel,
  hkDateString,
  lastNDates,
  monthLabel,
  monthStart,
} from "@shared/date";
import type {
  AddShotResult,
  DayTotals,
  HistoryState,
  JointRange,
  ShotRecord,
  ShotSource,
  SummaryState,
  TodayState,
} from "@shared/domain";
import { isAngleInRange, isShotSuccessful } from "@shared/shot";

export type LocalProfile = {
  id: string;
  name: string;
  createdAt: string;
};

export type JointInput = {
  angleId: AngleId;
  minAngle: number;
  maxAngle: number;
};

export type AddShotInput = {
  angles: { jointId: number; angle: number }[];
  source?: ShotSource;
};

type ProfileData = {
  joints: JointRange[];
  shots: ShotRecord[];
  nextShotId: number;
};

type StoredProfile = LocalProfile & { data: ProfileData };

export type StoreSnapshot = {
  ready: boolean;
  profiles: LocalProfile[];
  activeId: string | null;
  data: ProfileData | null;
  /** 每次寫入加一，用嚟觸發畫面重繪。 */
  version: number;
};

/* ------------------------------------------------------------------ */
/* IndexedDB                                                           */
/* ------------------------------------------------------------------ */

const DB_NAME = "artemis-realthit";
const DB_VERSION = 1;
const PROFILES = "profiles";
const META = "meta";

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(PROFILES)) db.createObjectStore(PROFILES, { keyPath: "id" });
      if (!db.objectStoreNames.contains(META)) db.createObjectStore(META, { keyPath: "key" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("無法開啟本機資料庫。"));
  });
  return dbPromise;
}

async function readAll<T>(store: string): Promise<T[]> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const request = db.transaction(store, "readonly").objectStore(store).getAll();
    request.onsuccess = () => resolve(request.result as T[]);
    request.onerror = () => reject(request.error);
  });
}

async function readOne<T>(store: string, key: string): Promise<T | undefined> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const request = db.transaction(store, "readonly").objectStore(store).get(key);
    request.onsuccess = () => resolve(request.result as T | undefined);
    request.onerror = () => reject(request.error);
  });
}

async function writeOne(store: string, value: unknown): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, "readwrite");
    tx.objectStore(store).put(value);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function removeOne(store: string, key: string): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, "readwrite");
    tx.objectStore(store).delete(key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

/* ------------------------------------------------------------------ */
/* 狀態                                                                */
/* ------------------------------------------------------------------ */

const DEFAULT_JOINTS = ["肩關節", "肘關節", "腕關節"];

function defaultData(): ProfileData {
  return {
    joints: DEFAULT_JOINTS.map((name, index) => ({
      id: index + 1,
      name,
      minAngle: 0,
      maxAngle: 180,
      rangeConfigured: false,
      angleId: "none" as const,
    })),
    shots: [],
    nextShotId: 1,
  };
}

let snapshot: StoreSnapshot = {
  ready: false,
  profiles: [],
  activeId: null,
  data: null,
  version: 0,
};

const listeners = new Set<() => void>();

function emit(next: Partial<StoreSnapshot>) {
  snapshot = { ...snapshot, ...next, version: snapshot.version + 1 };
  listeners.forEach(listener => listener());
}

export function subscribeStore(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getSnapshot(): StoreSnapshot {
  return snapshot;
}

function activeStored(profiles: StoredProfile[]): StoredProfile | null {
  return profiles.find(profile => profile.id === snapshot.activeId) ?? profiles[0] ?? null;
}

/** 讀返本機資料；首次開啟會自動建立一個預設使用者。 */
export async function initStore(): Promise<void> {
  try {
    let rows = await readAll<StoredProfile>(PROFILES);
    const meta = await readOne<{ key: string; value: string }>(META, "activeProfile");

    if (rows.length === 0) {
      const first: StoredProfile = {
        id: newId(),
        name: "我",
        createdAt: new Date().toISOString(),
        data: defaultData(),
      };
      await writeOne(PROFILES, first);
      rows = [first];
      await writeOne(META, { key: "activeProfile", value: first.id });
    }

    const activeId =
      meta?.value && rows.some(row => row.id === meta.value) ? meta.value : rows[0].id;

    emit({
      ready: true,
      profiles: rows.map(({ id, name, createdAt }) => ({ id, name, createdAt })),
      activeId,
      data: rows.find(row => row.id === activeId)?.data ?? defaultData(),
    });
  } catch (error) {
    console.error("[localStore] 無法載入本機資料", error);
    emit({ ready: true, profiles: [], activeId: null, data: null });
  }
}

function newId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `p-${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
}

async function persistActive(data: ProfileData): Promise<void> {
  const id = snapshot.activeId;
  if (!id) return;
  const profile = snapshot.profiles.find(item => item.id === id);
  if (!profile) return;
  await writeOne(PROFILES, { ...profile, data });
}

/** 更新現時使用者嘅資料，同時寫入本機。 */
async function updateData(mutate: (data: ProfileData) => ProfileData): Promise<void> {
  if (!snapshot.data) throw new Error("尚未建立本機使用者。");
  const next = mutate({
    ...snapshot.data,
    joints: [...snapshot.data.joints],
    shots: [...snapshot.data.shots],
  });
  emit({ data: next });
  await persistActive(next);
}

/* ------------------------------------------------------------------ */
/* 使用者                                                              */
/* ------------------------------------------------------------------ */

export async function createProfile(name: string): Promise<LocalProfile> {
  const trimmed = name.trim();
  if (trimmed.length === 0) throw new Error("請輸入名字。");
  const profile: StoredProfile = {
    id: newId(),
    name: trimmed.slice(0, 20),
    createdAt: new Date().toISOString(),
    data: defaultData(),
  };
  await writeOne(PROFILES, profile);
  await writeOne(META, { key: "activeProfile", value: profile.id });
  emit({
    profiles: [...snapshot.profiles, { id: profile.id, name: profile.name, createdAt: profile.createdAt }],
    activeId: profile.id,
    data: profile.data,
  });
  return { id: profile.id, name: profile.name, createdAt: profile.createdAt };
}

export async function switchProfile(id: string): Promise<void> {
  const profile = snapshot.profiles.find(item => item.id === id);
  if (!profile) return;
  const stored = await readOne<StoredProfile>(PROFILES, id);
  await writeOne(META, { key: "activeProfile", value: id });
  emit({ activeId: id, data: stored?.data ?? defaultData() });
}

export async function renameProfile(id: string, name: string): Promise<void> {
  const trimmed = name.trim();
  if (trimmed.length === 0) throw new Error("請輸入名字。");
  const stored = await readOne<StoredProfile>(PROFILES, id);
  if (!stored) return;
  await writeOne(PROFILES, { ...stored, name: trimmed.slice(0, 20) });
  emit({
    profiles: snapshot.profiles.map(item =>
      item.id === id ? { ...item, name: trimmed.slice(0, 20) } : item,
    ),
  });
}

export async function deleteProfile(id: string): Promise<void> {
  await removeOne(PROFILES, id);
  const rest = snapshot.profiles.filter(item => item.id !== id);
  if (rest.length === 0) {
    const fresh: StoredProfile = {
      id: newId(),
      name: "我",
      createdAt: new Date().toISOString(),
      data: defaultData(),
    };
    await writeOne(PROFILES, fresh);
    await writeOne(META, { key: "activeProfile", value: fresh.id });
    emit({
      profiles: [{ id: fresh.id, name: fresh.name, createdAt: fresh.createdAt }],
      activeId: fresh.id,
      data: fresh.data,
    });
    return;
  }
  const nextActive = snapshot.activeId === id ? rest[0].id : snapshot.activeId;
  await writeOne(META, { key: "activeProfile", value: nextActive });
  const stored = nextActive ? await readOne<StoredProfile>(PROFILES, nextActive) : null;
  emit({ profiles: rest, activeId: nextActive, data: stored?.data ?? defaultData() });
}

/* ------------------------------------------------------------------ */
/* 關節                                                                */
/* ------------------------------------------------------------------ */

export async function saveJoints(input: { joints: JointInput[] }): Promise<JointRange[]> {
  if (input.joints.length === 0) throw new Error("最少要有一個關節角度。");
  const seen = new Set<string>();
  for (const joint of input.joints) {
    const label = angleLabel(joint.angleId);
    if (joint.minAngle >= joint.maxAngle) {
      throw new Error(`「${label}」嘅下限角度要細過上限角度。`);
    }
    if (seen.has(joint.angleId)) {
      throw new Error(`「${label}」重複咗，同一個角度只可以揀一次。`);
    }
    seen.add(joint.angleId);
  }

  const joints: JointRange[] = input.joints.map((joint, index) => ({
    id: index + 1,
    name: angleLabel(joint.angleId),
    angleId: joint.angleId,
    minAngle: joint.minAngle,
    maxAngle: joint.maxAngle,
    rangeConfigured: true,
  }));

  await updateData(data => ({ ...data, joints }));
  return joints;
}

/* ------------------------------------------------------------------ */
/* 箭                                                                  */
/* ------------------------------------------------------------------ */

function dateOf(shot: ShotRecord): string {
  return hkDateString(new Date(shot.shotAt));
}

function totalsOf(date: string, shots: ShotRecord[]): DayTotals {
  const success = shots.filter(shot => shot.isSuccess).length;
  const total = shots.length;
  return {
    date,
    total,
    success,
    fail: total - success,
    successRate: total > 0 ? success / total : 0,
  };
}

export function buildToday(data: ProfileData | null, date = hkDateString()): TodayState {
  const shots = (data?.shots ?? []).filter(shot => dateOf(shot) === date);
  const all = data?.shots ?? [];
  return {
    date,
    dateLabel: formatDateLabel(date),
    totals: totalsOf(date, shots),
    shots,
    lastShot: all.length > 0 ? all[all.length - 1] : null,
    hasUnconfiguredJoints: (data?.joints ?? []).some(joint => !joint.rangeConfigured),
  };
}

export function buildSummary(data: ProfileData | null, date = hkDateString()): SummaryState {
  const from = monthStart(date);
  const shots = data?.shots ?? [];
  const todayShots = shots.filter(shot => dateOf(shot) === date);
  const monthShots = shots.filter(shot => {
    const day = dateOf(shot);
    return day >= from && day <= date;
  });
  return {
    today: { label: `今日 · ${formatDateLabel(date)}`, from: date, to: date, totals: totalsOf(date, todayShots) },
    month: {
      label: `本月 · ${monthLabel(date)}`,
      from,
      to: date,
      totals: totalsOf(from === date ? date : `${from}~${date}`, monthShots),
    },
  };
}

export function buildByDate(
  data: ProfileData | null,
  date: string,
): { date: string; dateLabel: string; totals: DayTotals; shots: ShotRecord[] } {
  const shots = (data?.shots ?? []).filter(shot => dateOf(shot) === date);
  return { date, dateLabel: formatDateLabel(date), totals: totalsOf(date, shots), shots };
}

export function buildHistory(data: ProfileData | null, days: number): HistoryState {
  const to = hkDateString();
  const from = addDays(to, -(days - 1));
  const shots = data?.shots ?? [];

  const byDate = new Map<string, ShotRecord[]>();
  for (const shot of shots) {
    const day = dateOf(shot);
    if (day < from || day > to) continue;
    const list = byDate.get(day) ?? [];
    list.push(shot);
    byDate.set(day, list);
  }

  const dayList = lastNDates(days, to).map(date => totalsOf(date, byDate.get(date) ?? []));
  const total = dayList.reduce((sum, day) => sum + day.total, 0);
  const success = dayList.reduce((sum, day) => sum + day.success, 0);

  const outOfRange = new Map<string, number>();
  for (const shot of shots) {
    const day = dateOf(shot);
    if (day < from || day > to) continue;
    for (const angle of shot.angles) {
      if (angle.inRange) continue;
      outOfRange.set(angle.jointName, (outOfRange.get(angle.jointName) ?? 0) + 1);
    }
  }

  const firstPracticeDate = shots.length > 0 ? dateOf(shots[0]) : null;

  return {
    from,
    to,
    days: dayList,
    totals: {
      date: `${from}~${to}`,
      total,
      success,
      fail: total - success,
      successRate: total > 0 ? success / total : 0,
    },
    jointOutOfRange: [...outOfRange.entries()]
      .map(([jointName, count]) => ({ jointName, count }))
      .sort((a, b) => b.count - a.count),
    firstPracticeDate,
  };
}

export async function addShot(input: AddShotInput): Promise<AddShotResult> {
  const data = snapshot.data;
  if (!data) throw new Error("尚未建立本機使用者。");
  const joints = data.joints;
  if (joints.length === 0) throw new Error("請先去「設定」加入關節角度。");

  const source: ShotSource = input.source ?? "manual";
  const provided = new Map(input.angles.map(item => [item.jointId, item.angle]));

  if (source === "manual") {
    const missing = joints.filter(joint => !provided.has(joint.id));
    if (missing.length > 0) {
      throw new Error(`請輸入埋：${missing.map(joint => joint.name).join("、")}`);
    }
  }

  const resolved = joints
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
    throw new Error("鏡頭未量到任何關節角度，試下調整鏡頭位置。");
  }

  const shot: ShotRecord = {
    id: data.nextShotId,
    shotAt: new Date().toISOString(),
    isSuccess: isShotSuccessful(resolved),
    angles: resolved,
    source,
  };

  await updateData(current => ({
    ...current,
    shots: [...current.shots, shot],
    nextShotId: current.nextShotId + 1,
  }));

  return { shot, today: buildToday(snapshot.data) };
}

export async function removeShot(id: number): Promise<TodayState> {
  const exists = snapshot.data?.shots.some(shot => shot.id === id);
  if (!exists) throw new Error("找不到這支箭。");
  await updateData(data => ({ ...data, shots: data.shots.filter(shot => shot.id !== id) }));
  return buildToday(snapshot.data);
}

/* ------------------------------------------------------------------ */
/* 備份                                                                */
/* ------------------------------------------------------------------ */

export type Backup = {
  app: "artemis-realthit";
  version: 1;
  exportedAt: string;
  profiles: StoredProfile[];
  activeId: string | null;
};

export async function exportBackup(): Promise<Backup> {
  const rows = await readAll<StoredProfile>(PROFILES);
  return {
    app: "artemis-realthit",
    version: 1,
    exportedAt: new Date().toISOString(),
    profiles: rows,
    activeId: snapshot.activeId,
  };
}

export async function importBackup(raw: unknown): Promise<number> {
  const backup = raw as Partial<Backup> | null;
  if (!backup || backup.app !== "artemis-realthit" || !Array.isArray(backup.profiles)) {
    throw new Error("呢個檔案唔係 Artemis 嘅備份。");
  }
  const rows: StoredProfile[] = [];
  for (const item of backup.profiles) {
    if (!item || typeof item.id !== "string" || typeof item.name !== "string") continue;
    const data = item.data ?? defaultData();
    rows.push({
      id: item.id,
      name: item.name,
      createdAt: item.createdAt ?? new Date().toISOString(),
      data: {
        joints: Array.isArray(data.joints) ? data.joints : defaultData().joints,
        shots: Array.isArray(data.shots) ? data.shots : [],
        nextShotId:
          typeof data.nextShotId === "number"
            ? data.nextShotId
            : (data.shots?.length ?? 0) + 1,
      },
    });
  }
  if (rows.length === 0) throw new Error("備份入面冇任何使用者。");

  for (const row of rows) await writeOne(PROFILES, row);
  const activeId = rows.some(row => row.id === backup.activeId) ? backup.activeId! : rows[0].id;
  await writeOne(META, { key: "activeProfile", value: activeId });
  emit({
    profiles: rows.map(({ id, name, createdAt }) => ({ id, name, createdAt })),
    activeId,
    data: rows.find(row => row.id === activeId)?.data ?? defaultData(),
  });
  return rows.length;
}
