import { router, useLocalSearchParams } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { useRef, useState } from "react";
import { Alert, View } from "react-native";
import {
  Category,
  getSeasons,
  getTx,
  getWorkSummary,
  saveTx,
  useIds,
  useQuery,
} from "../../../../../src/db";
import { showDate, money, today, toMinute } from "../../../../../src/format";
import {
  flash,
  Btn,
  C,
  confirm,
  DateField,
  Field,
  Screen,
  S,
  F,
  Icon,
} from "../../../../../src/ui";

const QUICK = [500000, 1000000, 1500000, 2000000, 3000000, 5000000];
const BIGQUICK = [5000000, 10000000, 15000000, 20000000, 30000000, 50000000];

export default function Entry() {
  const db = useSQLiteContext();
  const { sid, fid, cat, worker, tx } = useIds();
  // from: mở từ trang công, lưu xong thì quay lại đúng trang đó
  const { from, amount: preset } = useLocalSearchParams<{
    from?: string;
    amount?: string;
  }>();
  const [amount, setAmount] = useState<string>();
  const [note, setNote] = useState<string>();
  const [at, setAt] = useState<string>();
  const saving = useRef(false);

  const [data] = useQuery(
    async (d) => {
      const old = tx
        ? (await getTx(d, sid, fid)).find((t) => t.id === tx)
        : undefined;
      const workerId = old ? old.employee_id : (worker ?? null);
      return {
        old,
        workerId,
        // Số còn nợ người này tại vườn, chưa tính khoản đang sửa
        due: workerId
          ? ((await getWorkSummary(d, sid, fid)).find((w) => w.id === workerId)
              ?.due ?? 0) + (old?.amount ?? 0)
          : 0,
        season: (await getSeasons(d)).find((s) => s.id === sid)!,
        category: (await d.getFirstAsync<Category>(
          "SELECT * FROM categories WHERE id=?",
          old?.category_id ?? cat ?? 0,
        ))!,
        worker: await d.getFirstAsync<{ name: string }>(
          "SELECT name FROM employees WHERE id=?",
          workerId,
        ),
      };
    },
    [sid, fid, cat, worker, tx],
  );
  if (!data?.category) return null;

  const { old, season, category } = data;
  // Mùa đang mở: mặc định bây giờ. Mùa đã kết thúc: ngày kết thúc.
  const when =
    at ??
    old?.occurred_at ??
    (season.end_date ? `${season.end_date}T12:00` : toMinute(new Date()));
  const value = amount ?? String(old?.amount ?? preset ?? "");
  const memo = note ?? old?.note ?? "";
  const color = category.type === "income" ? C.thu : C.chi;

  async function save() {
    const n = Number(value);
    if (!Number.isSafeInteger(n) || n <= 0)
      return Alert.alert("Nhập số tiền lớn hơn 0");
    const day = when.slice(0, 10);
    if (day < season.start_date || day > (season.end_date ?? today())) {
      return Alert.alert(
        "Ngày không hợp lệ",
        `Bạn chọn ${showDate(day)}. Mùa vụ này nhận ngày từ ${showDate(season.start_date)} đến ${showDate(season.end_date ?? today())}.`,
      );
    }
    // Trả nhiều hơn số nợ thì hỏi lại. Sửa khoản cũ mà không tăng tiền thì thôi
    const over =
      !!data!.workerId &&
      n > Math.max(data!.due, 0) &&
      !(old && n <= old.amount);
    if (over) {
      const owed = Math.max(data!.due, 0);
      return Alert.alert(
        "Số tiền nhiều hơn số còn phải trả",
        `Trả công: ${money(owed)}\nỨng trước: ${money(n - owed)}`,
        [
          { text: "Sửa lại", style: "cancel" },
          { text: "Đồng ý", onPress: () => write(n) },
        ],
      );
    }
    await write(n);
  }

  async function write(n: number) {
    if (saving.current) return; // chống bấm Lưu hai lần
    saving.current = true;
    try {
      await saveTx(db, {
        id: tx,
        seasonId: sid,
        farmId: fid,
        categoryId: category.id,
        employeeId: data!.workerId,
        amount: n,
        at: when,
        note: memo,
      });
      const what = category.type === "income" ? "thu" : "chi";
      const who = data!.worker?.name;
      flash(
        tx
          ? "Đã cập nhật khoản " + what
          : `Đã ghi ${what} ${money(n)} ${who ? `cho ${who}` : `(${category.name})`}`,
      );
      if (from) router.back();
      else router.dismissTo(`/season/${sid}/farm/${fid}`);
    } catch (e) {
      saving.current = false;
      Alert.alert("Chưa lưu được", String(e));
    }
  }

  const remove = () =>
    confirm("Xóa khoản này?", money(old!.amount), async () => {
      await db.runAsync("DELETE FROM transactions WHERE id=?", old!.id);
      router.back();
    });

  const quickMaps = category.is_labor ? QUICK : BIGQUICK;
  return (
    <Screen
      icon={data.worker ? <Icon name="worker" size={F.title} /> : null}
      title={data.worker?.name ?? category.name}
      sub={data.worker ? `${category.name}, ${season.name}` : season.name}>
      <View
        style={{
          flexDirection: "row",
          flexWrap: "wrap",
          justifyContent: "space-between",
          rowGap: S.ms,
        }}>
        {quickMaps.map((q) => (
          <View key={q} style={{ width: "48.5%" }}>
            <Btn
              label={money(q)}
              color={value === String(q) ? C.coffee : undefined}
              onPress={() => setAmount(String(q))}
            />
          </View>
        ))}
      </View>
      <Field
        label="Số tiền (đồng)"
        value={value ? money(Number(value)).slice(0, -1) : ""}
        keyboardType="number-pad"
        onChangeText={(v) => setAmount(v.replace(/\D/g, "").slice(0, 12))}
      />
      <Field
        label="Ghi chú (không bắt buộc)"
        value={memo}
        onChangeText={setNote}
      />
      <DateField
        label="Ngày"
        value={when}
        min={season.start_date}
        max={season.end_date ?? today()}
        onChange={setAt}
        withTime
      />
      <Btn
        label={category.type === "income" ? "Lưu khoản thu" : "Lưu khoản chi"}
        color={color}
        big
        onPress={save}
      />
      {!!old && <Btn label="Xóa khoản này" danger onPress={remove} />}
    </Screen>
  );
}
