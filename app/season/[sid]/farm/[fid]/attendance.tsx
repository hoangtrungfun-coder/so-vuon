import { router } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { useState } from "react";
import { Alert, Text, View } from "react-native";
import {
  Attendance,
  getSeasons,
  pay,
  setSetting,
  useIds,
  useQuery,
  Worker,
} from "../../../../../src/db";
import { money, showDate, today } from "../../../../../src/format";
import {
  Actions,
  Btn,
  C,
  DateField,
  Field,
  flash,
  Group,
  GroupItem,
  Screen,
} from "../../../../../src/ui";

type Mode = "day" | "kg";
type Draft = { qty?: string; rate?: string };
const digits = (v: string) => v.replace(/\D/g, "").slice(0, 9);
const grouped = (v: string) => (v ? money(Number(v)).slice(0, -1) : "");
const nextDay: Record<string, string> = { "0": "1", "1": "0.5", "0.5": "0" };

export default function AttendanceScreen() {
  const db = useSQLiteContext();
  const { sid, fid } = useIds();
  const [date, setDate] = useState<string>();
  const [picked, setPicked] = useState<Mode>();
  const [drafts, setDrafts] = useState<Record<number, Draft>>({});
  const [common, setCommon] = useState<string>();
  const [name, setName] = useState<string | null>(null);

  const [data, reload] = useQuery(
    async (d) => {
      const season = (await getSeasons(d)).find((s) => s.id === sid)!;
      const settings = await d.getAllAsync<{ key: string; value: string }>(
        "SELECT * FROM settings",
      );
      const get = (k: string) => settings.find((s) => s.key === k)?.value;
      const day = date ?? season.end_date ?? today();
      return {
        season,
        day,
        mode: (get("work_mode") ?? "day") as Mode,
        kgRate: get("kg_rate") ?? "",
        workers: await d.getAllAsync<Worker>(
          "SELECT * FROM employees ORDER BY id DESC",
        ),
        saved: await d.getAllAsync<Attendance>(
          "SELECT * FROM attendance WHERE season_id=? AND farm_id=? AND work_date=?",
          sid,
          fid,
          day,
        ),
      };
    },
    [sid, fid, date],
  );
  if (!data) return null;

  const mode = picked ?? data.mode;
  const price = common ?? data.kgRate;

  const view = (w: Worker) => {
    const old = data.saved.find(
      (a) => a.employee_id === w.id && a.type === mode,
    );
    const draft = drafts[w.id] ?? {};
    const qty =
      draft.qty ?? (old ? String(old.qty) : mode === "day" ? "0" : "");
    const own =
      draft.rate ??
      (mode === "day"
        ? String(old?.rate ?? w.day_rate ?? "")
        : old && String(old.rate) !== data.kgRate
          ? String(old.rate)
          : "");
    const rate = Number(mode === "day" ? own : own || price);
    const amount = Number(qty.replace(",", ".")) || 0;
    return { old, qty, own, rate, amount };
  };
  const edit = (id: number, change: Draft) =>
    setDrafts({ ...drafts, [id]: { ...drafts[id], ...change } });
  const switchTo = async (next: Mode) => {
    setPicked(next);
    setDrafts({});
    await setSetting(db, "work_mode", next);
  };
  const total = data.workers.reduce((s, w) => {
    const v = view(w);
    return s + pay({ qty: v.amount, rate: v.rate });
  }, 0);

  async function addWorker() {
    if (!name?.trim()) return Alert.alert("Nhập tên người làm");
    await db.runAsync("INSERT INTO employees (name) VALUES (?)", name.trim());
    setName(null);
    reload();
  }

  async function save() {
    const { season, day, workers } = data!;
    if (day < season.start_date || day > (season.end_date ?? today())) {
      return Alert.alert(
        "Ngày không hợp lệ",
        `Bạn chọn ${showDate(day)}. Mùa vụ này nhận ngày từ ${showDate(season.start_date)} đến ${showDate(season.end_date ?? today())}.`,
      );
    }
    const changed = workers.filter((w) => drafts[w.id]);
    if (changed.length === 0) return Alert.alert("Chưa có gì thay đổi");
    const missing = changed.find(
      (w) => view(w).amount > 0 && !(view(w).rate > 0),
    );
    if (missing) return Alert.alert("Chưa có đơn giá", missing.name);
    await db.withTransactionAsync(async () => {
      for (const w of changed) {
        const v = view(w);
        const key = [sid, fid, w.id, day, mode];
        if (v.amount > 0) {
          await db.runAsync(
            `INSERT INTO attendance (season_id,farm_id,employee_id,work_date,type,qty,rate)
             VALUES (?,?,?,?,?,?,?)
             ON CONFLICT (season_id,farm_id,employee_id,work_date,type)
             DO UPDATE SET qty=excluded.qty, rate=excluded.rate`,
            [...key, v.amount, v.rate],
          );
          if (mode === "day")
            await db.runAsync(
              "UPDATE employees SET day_rate=? WHERE id=?",
              v.rate,
              w.id,
            );
        } else {
          await db.runAsync(
            "DELETE FROM attendance WHERE season_id=? AND farm_id=? AND employee_id=? AND work_date=? AND type=?",
            key,
          );
        }
      }
      if (mode === "kg" && price) await setSetting(db, "kg_rate", price);
    });
    flash(`Đã lưu chấm công ${changed.length} người`);
    router.back();
  }

  return (
    <Screen title="Chấm công" sub={data.season.name}>
      <View style={{ flexDirection: "row", gap: 10 }}>
        {(["day", "kg"] as const).map((m) => (
          <View key={m} style={{ flex: 1 }}>
            <Btn
              label={m === "day" ? "Theo ngày" : "Theo kg"}
              color={mode === m ? C.coffee : undefined}
              onPress={() => switchTo(m)}
            />
          </View>
        ))}
      </View>
      <DateField
        label="Ngày"
        value={data.day}
        min={data.season.start_date}
        max={data.season.end_date ?? today()}
        onChange={(v) => {
          setDate(v);
          setDrafts({});
        }}
      />
      {mode === "kg" && (
        <Field
          label="Giá mỗi kg (đồng)"
          keyboardType="number-pad"
          value={grouped(price)}
          onChangeText={(v) => setCommon(digits(v))}
        />
      )}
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
            label="Thêm"
            onConfirm={addWorker}
            onCancel={() => setName(null)}
          />
        </>
      )}
      {data.workers.map((w) => {
        const v = view(w);
        return (
          <Group
            key={w.id}
            title={w.name}
            total={pay({ qty: v.amount, rate: v.rate })}>
            <GroupItem>
              <View style={{ padding: 10, gap: 8 }}>
                {mode === "day" ? (
                  <>
                    <Btn
                      label={
                        v.amount === 1
                          ? "1 công"
                          : v.amount === 0.5
                            ? "½ công"
                            : "Nghỉ"
                      }
                      color={v.amount > 0 ? C.green : undefined}
                      onPress={() =>
                        edit(w.id, { qty: nextDay[String(v.amount)] ?? "0" })
                      }
                    />
                    {v.amount > 0 && (
                      <Field
                        label="Giá 1 công (đồng)"
                        keyboardType="number-pad"
                        value={grouped(v.own)}
                        onChangeText={(t) => edit(w.id, { rate: digits(t) })}
                      />
                    )}
                  </>
                ) : (
                  <>
                    <Field
                      label="Số kg"
                      keyboardType="decimal-pad"
                      value={v.qty}
                      onChangeText={(t) =>
                        edit(w.id, { qty: t.replace(/[^\d.,]/g, "") })
                      }
                    />
                    {v.amount > 0 && (
                      <Field
                        label="Giá riêng (để trống = giá chung)"
                        keyboardType="number-pad"
                        value={grouped(v.own)}
                        onChangeText={(t) => edit(w.id, { rate: digits(t) })}
                      />
                    )}
                  </>
                )}
                <Btn
                  link
                  color={C.coffee}
                  label="Xem công"
                  onPress={() =>
                    router.push(
                      `/season/${sid}/farm/${fid}/work?worker=${w.id}`,
                    )
                  }
                />
              </View>
            </GroupItem>
          </Group>
        );
      })}
      <Text style={{ fontSize: 19, fontWeight: "700", color: C.ink }}>
        Tổng tiền công: {money(total)}
      </Text>
      <Btn label="Lưu chấm công" color={C.coffee} big onPress={save} />
    </Screen>
  );
}
