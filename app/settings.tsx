import { router } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { useState } from "react";
import { Alert } from "react-native";
import { Farm, migrate, useQuery } from "../src/db";
import { Btn, confirm, Field, Screen } from "../src/ui";

export default function Settings() {
  const db = useSQLiteContext();
  const [farms, reload] = useQuery((d) =>
    d.getAllAsync<Farm>("SELECT id, name FROM farms ORDER BY id"),
  );
  const [edits, setEdits] = useState<Record<number, string>>({});

  async function save() {
    for (const [id, name] of Object.entries(edits)) {
      if (name.trim())
        await db.runAsync(
          "UPDATE farms SET name=? WHERE id=?",
          name.trim(),
          Number(id),
        );
    }
    setEdits({});
    reload();
    Alert.alert("Đã lưu");
  }

  const reset = () =>
    confirm("Xoá toàn bộ dữ liệu?", "Không thể lấy lại.", async () => {
      // Xoá bảng con trước, rồi tạo lại như lần mở đầu tiên
      await db.execAsync(`
        DROP TABLE IF EXISTS attendance; DROP TABLE allocations; DROP TABLE transactions; DROP TABLE settings;
        DROP TABLE employees; DROP TABLE categories; DROP TABLE seasons; DROP TABLE farms;
        PRAGMA user_version = 0;
      `);
      await migrate(db);
      router.dismissTo("/");
    });

  return (
    <Screen title="Cài đặt">
      {farms?.map((f) => (
        <Field
          key={f.id}
          label="Tên vườn"
          value={edits[f.id] ?? f.name}
          onChangeText={(v) => setEdits({ ...edits, [f.id]: v })}
        />
      ))}
      <Btn label="Lưu tên vườn" onPress={save} />
      {__DEV__ && (
        <Btn label="Xoá toàn bộ dữ liệu (chỉ bản dev)" danger onPress={reset} />
      )}
    </Screen>
  );
}
