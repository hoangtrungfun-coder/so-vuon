import * as DocumentPicker from "expo-document-picker";
import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import type { SQLiteBindValue, SQLiteDatabase } from "expo-sqlite";
import { setSetting } from "./db";
import { today } from "./format";

/** Bảng cha đứng trước bảng con */
const TABLES = [
  "farms",
  "seasons",
  "categories",
  "employees",
  "transactions",
  "allocations",
  "attendance",
  "settings",
];
type Row = Record<string, SQLiteBindValue>;
export type Backup = {
  app: "so-vuon";
  version: number;
  date: string;
  tables: Record<string, Row[]>;
};

const version = async (db: SQLiteDatabase) =>
  (await db.getFirstAsync<{ user_version: number }>("PRAGMA user_version"))!
    .user_version;

/** Tạo tệp sao lưu và mở bảng chia sẻ để chọn nơi lưu */
export async function exportBackup(db: SQLiteDatabase) {
  const tables: Backup["tables"] = {};
  await db.withTransactionAsync(async () => {
    for (const t of TABLES)
      tables[t] = await db.getAllAsync<Row>(`SELECT * FROM ${t}`);
  });
  const data: Backup = {
    app: "so-vuon",
    version: await version(db),
    date: today(),
    tables,
  };
  const file = new File(Paths.cache, `so-vuon-${data.date}.json`);
  file.create({ overwrite: true });
  file.write(JSON.stringify(data));
  await Sharing.shareAsync(file.uri, {
    mimeType: "application/json",
    UTI: "public.json",
  });
  await setSetting(db, "last_backup", data.date);
}

/** Chọn tệp và kiểm tra. Trả về null nếu người dùng huỷ */
export async function pickBackup(db: SQLiteDatabase): Promise<Backup | null> {
  const picked = await DocumentPicker.getDocumentAsync({ type: "*/*" });
  if (picked.canceled) return null;
  let data: Backup;
  try {
    data = JSON.parse(await new File(picked.assets[0].uri).text());
  } catch {
    throw new Error("Không đọc được tệp này.");
  }
  // Tệp cũ hơn có thể chưa có bảng chấm công
  if (data?.app !== "so-vuon" || !Array.isArray(data.tables?.farms)) {
    throw new Error("Đây không phải tệp sao lưu của Sổ Vườn.");
  }
  if (data.version > (await version(db))) {
    throw new Error("Tệp được tạo từ bản app mới hơn. Hãy cập nhật app trước.");
  }
  return data;
}

/** Thay toàn bộ dữ liệu. Lỗi giữa chừng thì dữ liệu cũ được giữ nguyên */
export async function restoreBackup(db: SQLiteDatabase, data: Backup) {
  await db.withTransactionAsync(async () => {
    for (const t of [...TABLES].reverse())
      await db.runAsync(`DELETE FROM ${t}`);
    for (const t of TABLES) {
      // Chỉ nhận cột có thật trong bảng
      const columns = (
        await db.getAllAsync<{ name: string }>(`PRAGMA table_info(${t})`)
      ).map((c) => c.name);
      for (const row of data.tables[t] ?? []) {
        const keys = columns.filter((c) => c in row);
        await db.runAsync(
          `INSERT INTO ${t} (${keys.join(",")}) VALUES (${keys.map(() => "?").join(",")})`,
          keys.map((k) => row[k]),
        );
      }
    }
  });
}

/** Cần nhắc khi có dữ liệu mà chưa sao lưu, hoặc đã quá 14 ngày */
export async function needsBackup(db: SQLiteDatabase) {
  const used = await db.getFirstAsync(
    "SELECT 1 FROM transactions UNION ALL SELECT 1 FROM attendance LIMIT 1",
  );
  if (!used) return false;
  const last = await db.getFirstAsync<{ value: string }>(
    "SELECT value FROM settings WHERE key = 'last_backup'",
  );
  return !last || Date.parse(today()) - Date.parse(last.value) > 14 * 86400000;
}
