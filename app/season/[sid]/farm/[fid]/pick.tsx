import { router } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { useRef, useState } from "react";
import {
  Alert,
  Pressable,
  ScrollView,
  ScrollViewInstance,
  Text,
  View,
} from "react-native";
import { Category, useIds, useQuery } from "../../../../../src/db";
import {
  F,
  Actions,
  Btn,
  C,
  Field,
  Screen,
  S,
  R,
  person,
} from "../../../../../src/ui";

/** Trượt sang trái để lộ nút Xóa */
function SwipeRow({
  children,
  onDelete,
}: {
  children: React.ReactNode;
  onDelete: () => void;
}) {
  const [width, setWidth] = useState(0);
  const ref = useRef<ScrollViewInstance>(null);
  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      <ScrollView
        ref={ref}
        horizontal
        showsHorizontalScrollIndicator={false}
        bounces={false}
        snapToOffsets={[0, 96]}
        decelerationRate="fast"
        keyboardShouldPersistTaps="handled">
        <View style={{ width: width || undefined }}>{children}</View>
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            ref.current?.scrollTo({ x: 0 });
            onDelete();
          }}
          style={{
            width: 88,
            marginLeft: S.sm,
            borderRadius: R.lg,
            backgroundColor: C.chi,
            alignItems: "center",
            justifyContent: "center",
          }}>
          <Text
            style={{ color: C.white, fontSize: F.heading, fontWeight: "700" }}>
            Xoá
          </Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

export default function Pick() {
  const db = useSQLiteContext();
  const { sid, fid, type = "expense" } = useIds();
  const [list, reload] = useQuery(
    (d) =>
      d.getAllAsync<Category>(
        // Chi công đi qua mục Công, không hiện ở đây
        "SELECT * FROM categories WHERE type=? AND is_labor=0 ORDER BY id",
        type,
      ),
    [type],
  );
  const [name, setName] = useState<string | null>(null);
  const base = `/season/${sid}/farm/${fid}` as const;
  const go = (id: number, labor: number) =>
    router.push(`${base}/${labor ? "worker" : "entry"}?cat=${id}`);
  const word = type === "income" ? "thu" : "chi";

  async function remove(c: Category) {
    const used = await db.getFirstAsync(
      "SELECT 1 FROM transactions WHERE category_id=? LIMIT 1",
      c.id,
    );
    if (used || c.is_labor)
      return Alert.alert("Mục này đã có dữ liệu, không thể xoá.");
    await db.runAsync("DELETE FROM categories WHERE id=?", c.id);
    reload();
  }

  async function create() {
    const n = name?.trim();
    if (!n) return Alert.alert("Nhập tên khoản");
    await db.runAsync(
      "INSERT OR IGNORE INTO categories (name, type) VALUES (?,?)",
      n,
      type,
    );
    const c = await db.getFirstAsync<Category>(
      "SELECT * FROM categories WHERE type=? AND name=?",
      type,
      n,
    );
    setName(null);
    if (c?.is_labor) {
      return Alert.alert("Chi công nằm ở nút Công của màn hình vườn.");
    }
    if (c) go(c.id, c.is_labor);
  }

  return (
    <Screen title={`Khoản ${word}`}>
      <Text style={{ fontSize: F.hint, fontStyle: "italic", color: C.soft }}>
        Trượt sang trái để xoá
      </Text>
      {/* Xếp một cột để mỗi dòng luôn rộng hết màn hình, nút Xoá mới được ẩn */}
      <View style={{ rowGap: S.ms }}>
        {list?.map((c) => {
          const button = (
            <Btn
              label={c.is_labor ? person(c.name, F.button) : c.name}
              onPress={() => go(c.id, c.is_labor)}
            />
          );
          // Công có luồng riêng nên không cho xoá
          return (
            <View key={c.id}>
              <SwipeRow onDelete={() => remove(c)}>{button}</SwipeRow>
            </View>
          );
        })}
      </View>
      {name === null ? (
        <Btn add label={`＋ Khoản ${word} mới`} onPress={() => setName("")} />
      ) : (
        <>
          <Field
            label="Tên khoản mới"
            value={name}
            onChangeText={setName}
            autoFocus
          />
          <Actions
            label="Tạo và chọn"
            onConfirm={create}
            onCancel={() => setName(null)}
          />
        </>
      )}
    </Screen>
  );
}
