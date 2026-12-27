import { router } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { useState } from "react";
import { Alert, Pressable, Text, View } from "react-native";
import { exportBackup, pickBackup, restoreBackup } from "../src/backup";
import { showDate } from "../src/format";
import { Farm, migrate, setSetting, useQuery } from "../src/db";
import {
  applyTheme,
  Btn,
  C,
  confirm,
  F,
  Field,
  R,
  S,
  Screen,
  THEMES,
  ThemeId,
  useTheme,
} from "../src/ui";

export default function Settings() {
  const db = useSQLiteContext();
  const [farms, reload] = useQuery((d) =>
    d.getAllAsync<Farm>("SELECT id, name FROM farms ORDER BY id"),
  );
  const theme = useTheme();
  const pickTheme = async (id: ThemeId) => {
    await setSetting(db, "theme", id);
    applyTheme(id);
  };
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

  const [last, reloadLast] = useQuery((d) =>
    d.getFirstAsync<{ value: string }>(
      "SELECT value FROM settings WHERE key = 'last_backup'",
    ),
  );

  async function backup() {
    try {
      await exportBackup(db);
      reloadLast();
    } catch (e) {
      Alert.alert("Chưa sao lưu được", String(e));
    }
  }

  async function restore() {
    try {
      const data = await pickBackup(db);
      if (!data) return;
      confirm(
        "Khôi phục dữ liệu?",
        `Toàn bộ dữ liệu hiện tại sẽ được thay bằng bản sao lưu ngày ${showDate(data.date)}.`,
        async () => {
          try {
            await restoreBackup(db, data);
            const saved = await db.getFirstAsync<{ value: string }>(
              "SELECT value FROM settings WHERE key = 'theme'",
            );
            applyTheme(saved?.value);
            router.dismissTo("/");
            Alert.alert("Đã khôi phục dữ liệu");
          } catch (e) {
            Alert.alert(
              "Chưa khôi phục được, dữ liệu cũ vẫn giữ nguyên",
              String(e),
            );
          }
        },
      );
    } catch (e) {
      Alert.alert(
        "Chưa khôi phục được",
        e instanceof Error ? e.message : String(e),
      );
    }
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
      applyTheme();
      router.dismissTo("/");
    });

  return (
    <Screen title="Cài đặt">
      <Text style={{ fontSize: F.heading, fontWeight: "700", color: C.ink }}>
        Sao lưu dữ liệu
      </Text>
      <Text style={{ fontSize: F.body, color: C.soft }}>
        {last
          ? `Sao lưu gần nhất: ${showDate(last.value)}`
          : "Chưa sao lưu lần nào"}
      </Text>
      <Btn label="Sao lưu dữ liệu" color={C.coffee} big onPress={backup} />
      <Btn label="Khôi phục từ tệp" onPress={restore} />
      {farms?.map((f) => (
        <Field
          key={f.id}
          label="Tên vườn"
          value={edits[f.id] ?? f.name}
          onChangeText={(v) => setEdits({ ...edits, [f.id]: v })}
        />
      ))}
      <Btn label="Lưu tên vườn" onPress={save} />
      <Text style={{ fontSize: F.heading, fontWeight: "700", color: C.ink }}>
        Giao diện màu
      </Text>
      {(Object.keys(THEMES) as ThemeId[]).map((id) => {
        const { name, colors } = THEMES[id];
        return (
          <Pressable
            key={id}
            accessibilityRole="button"
            accessibilityState={{ selected: id === theme }}
            onPress={() => pickTheme(id)}
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: S.sm,
              padding: S.lg,
              borderRadius: R.lg,
              borderWidth: 2,
              backgroundColor: C.white,
              borderColor: id === theme ? C.coffee : C.line,
            }}>
            <Text style={{ flex: 1, fontSize: F.row, color: C.ink }}>
              {id === theme ? "✓ " : ""}
              {name}
            </Text>
            {[
              colors.coffee,
              colors.chi,
              colors.thu,
              colors.green,
              colors.bg,
            ].map((color, i) => (
              <View
                key={i}
                style={{
                  width: 20,
                  height: 20,
                  borderRadius: 10,
                  borderWidth: 1,
                  borderColor: C.line,
                  backgroundColor: color,
                }}
              />
            ))}
          </Pressable>
        );
      })}
      {__DEV__ && (
        <Btn label="Xoá toàn bộ dữ liệu (chỉ bản dev)" danger onPress={reset} />
      )}
    </Screen>
  );
}
