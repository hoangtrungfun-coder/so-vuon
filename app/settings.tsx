import { router } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { useState } from "react";
import { Alert, Pressable, Text, View } from "react-native";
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
