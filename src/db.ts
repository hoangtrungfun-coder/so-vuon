import { useFocusEffect, useLocalSearchParams } from "expo-router";
import { useSQLiteContext, type SQLiteDatabase } from "expo-sqlite";
import { useCallback, useState } from "react";
import { SCHEMA } from "./schema";
import { today } from "./format";

/** v2: chấm công theo ngày hoặc theo kg */
const V2 = `
CREATE TABLE attendance (
  id INTEGER PRIMARY KEY,
  season_id INTEGER NOT NULL REFERENCES seasons(id),
  farm_id INTEGER NOT NULL REFERENCES farms(id),
  employee_id INTEGER NOT NULL REFERENCES employees(id),
  work_date TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('day','kg')),
  qty REAL NOT NULL CHECK (qty > 0),
  rate INTEGER NOT NULL CHECK (rate > 0),
  UNIQUE (season_id, farm_id, employee_id, work_date, type)
);
ALTER TABLE employees ADD COLUMN day_rate INTEGER;
PRAGMA user_version = 2;
`;

/** v3: tên mùa vụ tự đặt, NULL thì tính từ năm */
const V3 = `
ALTER TABLE seasons ADD COLUMN name TEXT;
PRAGMA user_version = 3;
`;

export async function migrate(db: SQLiteDatabase) {
  await db.execAsync("PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;");
  const row = await db.getFirstAsync<{ user_version: number }>(
    "PRAGMA user_version",
  );
  const version = row?.user_version ?? 0;
  if (version < 1) {
    await db.withTransactionAsync(() =>
      db.execAsync(SCHEMA + "PRAGMA user_version = 1;"),
    );
  }
  if (version < 2) await db.withTransactionAsync(() => db.execAsync(V2));
  if (version < 3) await db.withTransactionAsync(() => db.execAsync(V3));
}

export type Farm = { id: number; name: string };
export type Season = {
  id: number;
  start_date: string;
  end_date: string | null;
  name: string;
};
export type Category = {
  id: number;
  name: string;
  type: "income" | "expense";
  is_labor: number;
};
export type Employee = { id: number; name: string };
export type Tx = {
  id: number;
  category_id: number;
  employee_id: number | null;
  amount: number;
  occurred_at: string;
  note: string | null;
  category: string;
  type: "income" | "expense";
  employee: string | null;
  farm_id: number;
  farm: string;
};

/** Tên tính từ ngày; trùng tên thì thêm (2), (3)... */
export async function getSeasons(db: SQLiteDatabase): Promise<Season[]> {
  const rows = await db.getAllAsync<
    Omit<Season, "name"> & { name: string | null }
  >("SELECT * FROM seasons ORDER BY start_date, id");
  const seen: Record<string, number> = {};
  return rows
    .map((s) => {
      if (s.name) return { ...s, name: s.name };
      const a = s.start_date.slice(0, 4);
      const b = (s.end_date ?? s.start_date).slice(0, 4);
      const base = `Mùa vụ ${a === b ? a : `${a}-${b}`}`;
      const n = (seen[base] = (seen[base] ?? 0) + 1);
      return { ...s, name: n > 1 ? `${base} (${n})` : base };
    })
    .reverse();
}

export function getTx(db: SQLiteDatabase, seasonId: number, farmId?: number) {
  return db.getAllAsync<Tx>(
    `SELECT t.id, t.category_id, t.employee_id, a.amount, t.occurred_at, t.note,
       c.name AS category, c.type, e.name AS employee, f.id AS farm_id, f.name AS farm
     FROM transactions t
     JOIN allocations a ON a.transaction_id = t.id
     JOIN categories c ON c.id = t.category_id
     JOIN farms f ON f.id = a.farm_id
     LEFT JOIN employees e ON e.id = t.employee_id
     WHERE t.season_id = ? AND (? IS NULL OR a.farm_id = ?)
     ORDER BY t.occurred_at DESC, t.id DESC`,
    seasonId,
    farmId ?? null,
    farmId ?? null,
  );
}

export const totals = (list: Tx[]) => {
  const sum = (type: Tx["type"]) =>
    list.filter((t) => t.type === type).reduce((s, t) => s + t.amount, 0);
  const income = sum("income"),
    expense = sum("expense");
  return { income, expense, balance: income - expense };
};

export async function saveTx(
  db: SQLiteDatabase,
  t: {
    id?: number;
    seasonId: number;
    farmId: number;
    categoryId: number;
    employeeId: number | null;
    amount: number;
    at: string;
    note: string;
  },
) {
  await db.withTransactionAsync(async () => {
    const values = [
      t.seasonId,
      t.categoryId,
      t.employeeId,
      t.amount,
      t.at,
      t.note.trim() || null,
    ];
    let id = t.id;
    if (id) {
      await db.runAsync(
        `UPDATE transactions SET season_id=?, category_id=?, employee_id=?, amount=?, occurred_at=?, note=?,
         updated_at=datetime('now') WHERE id=?`,
        [...values, id],
      );
      await db.runAsync("DELETE FROM allocations WHERE transaction_id=?", id);
    } else {
      const r = await db.runAsync(
        "INSERT INTO transactions (season_id,category_id,employee_id,amount,occurred_at,note) VALUES (?,?,?,?,?,?)",
        values,
      );
      id = r.lastInsertRowId;
    }
    await db.runAsync(
      "INSERT INTO allocations VALUES (?,?,?)",
      id,
      t.farmId,
      t.amount,
    );
  });
}

/** Trả về thông báo lỗi, hoặc null nếu khoảng ngày hợp lệ. Hai mùa được phép chạm nhau một ngày. */
export async function checkSeasonDates(
  db: SQLiteDatabase,
  start: string,
  end: string | null,
  id = 0,
) {
  if (start > today() || (end && end > today()))
    return "Không chọn ngày trong tương lai.";
  if (end && end < start) return "Ngày kết thúc phải sau ngày bắt đầu.";
  const last = end ?? "9999-12-31";
  const overlap = await db.getFirstAsync(
    `SELECT 1 FROM seasons WHERE id <> ? AND start_date < ? AND COALESCE(end_date,'9999-12-31') > ?`,
    id,
    last,
    start,
  );
  if (overlap) return "Khoảng thời gian bị chồng với mùa vụ khác.";
  const outside = await db.getFirstAsync(
    "SELECT 1 FROM transactions WHERE season_id = ? AND (date(occurred_at) < ? OR date(occurred_at) > ?)",
    id,
    start,
    last,
  );
  const worked = await db.getFirstAsync(
    "SELECT 1 FROM attendance WHERE season_id = ? AND (work_date < ? OR work_date > ?)",
    id,
    start,
    last,
  );
  return outside || worked
    ? "Có giao dịch hoặc chấm công nằm ngoài khoảng ngày này."
    : null;
}

export const setSetting = (db: SQLiteDatabase, key: string, value: string) =>
  db.runAsync("INSERT OR REPLACE INTO settings VALUES (?,?)", key, value);

/** Nạp lại dữ liệu mỗi khi màn hình được mở. */
export function useQuery<T>(
  query: (db: SQLiteDatabase) => Promise<T>,
  deps: unknown[] = [],
) {
  const db = useSQLiteContext();
  const [data, setData] = useState<T>();
  const [tick, setTick] = useState(0);
  useFocusEffect(
    useCallback(() => {
      let on = true;
      query(db)
        .then((d) => on && setData(d))
        .catch(console.error);
      return () => {
        on = false;
      };
    }, [db, tick, ...deps]),
  );
  return [data, () => setTick((x) => x + 1)] as const;
}

export function useIds() {
  const p = useLocalSearchParams<Record<string, string>>();
  const num = (v?: string) => (v ? Number(v) : undefined);
  return {
    sid: Number(p.sid),
    fid: Number(p.fid),
    cat: num(p.cat),
    worker: num(p.worker),
    tx: num(p.tx),
    farm: num(p.farm),
    type: p.type,
  };
}

export type Worker = { id: number; name: string; day_rate: number | null };
export type Attendance = {
  id: number;
  employee_id: number;
  work_date: string;
  type: "day" | "kg";
  qty: number;
  rate: number;
  farm: string;
};
export const pay = (a: { qty: number; rate: number }) =>
  Math.round(a.qty * a.rate);

export type WorkerSum = {
  id: number;
  name: string;
  days: number;
  kg: number;
  earned: number;
  paid: number;
  due: number;
  /** Phần tiền đã đưa dùng để trả công */
  settled: number;
  /** Phần đưa vượt tiền công, được trừ dần khi chấm thêm công */
  advance: number;
};

/** Tách tiền đã đưa thành phần trả công và phần ứng trước */
export const split = (earned: number, paid: number) => ({
  settled: Math.min(paid, earned),
  advance: Math.max(paid - earned, 0),
});

/** Công của từng người tại một vườn trong mùa, người tạo sau ở trên */
export async function getWorkSummary(
  db: SQLiteDatabase,
  seasonId: number,
  farmId: number,
) {
  const days = await db.getAllAsync<Attendance & { name: string }>(
    `SELECT a.*, e.name FROM attendance a JOIN employees e ON e.id = a.employee_id
     WHERE a.season_id=? AND a.farm_id=?`,
    seasonId,
    farmId,
  );
  const paid = (await getTx(db, seasonId, farmId)).filter(
    (t) => t.employee_id !== null,
  );
  const map = new Map<number, WorkerSum>();
  const get = (id: number, name: string) => {
    if (!map.has(id)) {
      const zero = {
        days: 0,
        kg: 0,
        earned: 0,
        paid: 0,
        due: 0,
        settled: 0,
        advance: 0,
      };
      map.set(id, { id, name, ...zero });
    }
    return map.get(id)!;
  };
  const all = await db.getAllAsync<{ id: number; name: string }>(
    "SELECT id, name FROM employees",
  );
  for (const e of all) get(e.id, e.name);
  for (const a of days) {
    const w = get(a.employee_id, a.name);
    w[a.type === "day" ? "days" : "kg"] += a.qty;
    w.earned += pay(a);
  }
  for (const t of paid) get(t.employee_id!, t.employee ?? "").paid += t.amount;
  return [...map.values()]
    .map((w) => ({ ...w, due: w.earned - w.paid, ...split(w.earned, w.paid) }))
    .sort((a, b) => b.id - a.id);
}

/** Không lấy tiền ứng của người này trừ vào nợ của người khác */
export const unpaid = (list: WorkerSum[]) =>
  list.reduce((s, w) => s + Math.max(w.due, 0), 0);
