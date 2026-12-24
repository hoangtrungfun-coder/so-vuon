import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext, type SQLiteDatabase } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { SCHEMA } from './schema';
import { today } from './format';

export async function migrate(db: SQLiteDatabase) {
  await db.execAsync('PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;');
  const v = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  if (!v?.user_version) {
    await db.withTransactionAsync(() => db.execAsync(SCHEMA + 'PRAGMA user_version = 1;'));
  }
}

export type Farm = { id: number; name: string };
export type Season = { id: number; start_date: string; end_date: string | null; name: string };
export type Category = { id: number; name: string; type: 'income' | 'expense'; is_labor: number };
export type Employee = { id: number; name: string };
export type Tx = {
  id: number; category_id: number; employee_id: number | null; amount: number;
  occurred_at: string; note: string | null; category: string; type: 'income' | 'expense';
  employee: string | null; farm_id: number; farm: string;
};

/** Tên tính từ ngày; trùng tên thì thêm (2), (3)... */
export async function getSeasons(db: SQLiteDatabase): Promise<Season[]> {
  const rows = await db.getAllAsync<Omit<Season, 'name'>>('SELECT * FROM seasons ORDER BY start_date, id');
  const seen: Record<string, number> = {};
  return rows.map((s) => {
    const a = s.start_date.slice(0, 4);
    const b = (s.end_date ?? s.start_date).slice(0, 4);
    const base = `Mùa vụ ${a === b ? a : `${a}-${b}`}`;
    const n = (seen[base] = (seen[base] ?? 0) + 1);
    return { ...s, name: n > 1 ? `${base} (${n})` : base };
  }).reverse();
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
    seasonId, farmId ?? null, farmId ?? null);
}

export const totals = (list: Tx[]) => {
  const sum = (type: Tx['type']) => list.filter((t) => t.type === type).reduce((s, t) => s + t.amount, 0);
  const income = sum('income'), expense = sum('expense');
  return { income, expense, balance: income - expense };
};

export async function saveTx(db: SQLiteDatabase, t: {
  id?: number; seasonId: number; farmId: number; categoryId: number;
  employeeId: number | null; amount: number; at: string; note: string;
}) {
  await db.withTransactionAsync(async () => {
    const values = [t.seasonId, t.categoryId, t.employeeId, t.amount, t.at, t.note.trim() || null];
    let id = t.id;
    if (id) {
      await db.runAsync(
        `UPDATE transactions SET season_id=?, category_id=?, employee_id=?, amount=?, occurred_at=?, note=?,
         updated_at=datetime('now') WHERE id=?`, [...values, id]);
      await db.runAsync('DELETE FROM allocations WHERE transaction_id=?', id);
    } else {
      const r = await db.runAsync(
        'INSERT INTO transactions (season_id,category_id,employee_id,amount,occurred_at,note) VALUES (?,?,?,?,?,?)', values);
      id = r.lastInsertRowId;
    }
    await db.runAsync('INSERT INTO allocations VALUES (?,?,?)', id, t.farmId, t.amount);
  });
}

/** Trả về thông báo lỗi, hoặc null nếu khoảng ngày hợp lệ. Hai mùa được phép chạm nhau một ngày. */
export async function checkSeasonDates(db: SQLiteDatabase, start: string, end: string | null, id = 0) {
  if (start > today() || (end && end > today())) return 'Không chọn ngày trong tương lai.';
  if (end && end < start) return 'Ngày kết thúc phải sau ngày bắt đầu.';
  const last = end ?? '9999-12-31';
  const overlap = await db.getFirstAsync(
    `SELECT 1 FROM seasons WHERE id <> ? AND start_date < ? AND COALESCE(end_date,'9999-12-31') > ?`,
    id, last, start);
  if (overlap) return 'Khoảng thời gian bị chồng với mùa vụ khác.';
  const outside = await db.getFirstAsync(
    'SELECT 1 FROM transactions WHERE season_id = ? AND (date(occurred_at) < ? OR date(occurred_at) > ?)',
    id, start, last);
  return outside ? 'Có giao dịch nằm ngoài khoảng ngày này.' : null;
}

export const setSetting = (db: SQLiteDatabase, key: string, value: string) =>
  db.runAsync('INSERT OR REPLACE INTO settings VALUES (?,?)', key, value);

/** Nạp lại dữ liệu mỗi khi màn hình được mở. */
export function useQuery<T>(query: (db: SQLiteDatabase) => Promise<T>, deps: unknown[] = []) {
  const db = useSQLiteContext();
  const [data, setData] = useState<T>();
  const [tick, setTick] = useState(0);
  useFocusEffect(useCallback(() => {
    let on = true;
    query(db).then((d) => on && setData(d)).catch(console.error);
    return () => { on = false; };
  }, [db, tick, ...deps]));
  return [data, () => setTick((x) => x + 1)] as const;
}

export function useIds() {
  const p = useLocalSearchParams<Record<string, string>>();
  const num = (v?: string) => (v ? Number(v) : undefined);
  return { sid: Number(p.sid), fid: Number(p.fid), cat: num(p.cat), worker: num(p.worker), tx: num(p.tx), farm: num(p.farm), type: p.type };
}
