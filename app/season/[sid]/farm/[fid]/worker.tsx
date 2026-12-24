import { router } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { useState } from "react";
import { Alert } from "react-native";
import { Employee, useIds, useQuery } from "../../../../../src/db";
import { plain } from "../../../../../src/format";
import { Actions, Btn, C, Field, Screen } from "../../../../../src/ui";

export default function Worker() {
  const db = useSQLiteContext();
  const { sid, fid, cat } = useIds();
  const [list] = useQuery((d) =>
    d.getAllAsync<Employee>("SELECT * FROM employees ORDER BY name"),
  );
  const [search, setSearch] = useState("");
  const [name, setName] = useState<string | null>(null);
  const go = (id: number) =>
    router.push(`/season/${sid}/farm/${fid}/entry?cat=${cat}&worker=${id}`);

  async function create() {
    if (!name?.trim()) return Alert.alert("Nhập tên người làm");
    const r = await db.runAsync(
      "INSERT INTO employees (name) VALUES (?)",
      name.trim(),
    );
    setName(null);
    go(r.lastInsertRowId);
  }

  return (
    <Screen title="Chọn công" sub="Trả công cho ai?">
      {name === null ? (
        <Btn add label="＋ Thêm công mới" onPress={() => setName("")} />
      ) : (
        <>
          <Field
            label="Tên người làm"
            value={name}
            onChangeText={setName}
            autoFocus
          />
          <Actions
            label="Thêm và chọn"
            onConfirm={create}
            onCancel={() => setName(null)}
          />
        </>
      )}
      <Field label="Tìm tên" value={search} onChangeText={setSearch} />
      {list
        ?.filter((e) => plain(e.name).includes(plain(search)))
        .map((e) => (
          <Btn key={e.id} label={e.name} onPress={() => go(e.id)} />
        ))}
    </Screen>
  );
}
