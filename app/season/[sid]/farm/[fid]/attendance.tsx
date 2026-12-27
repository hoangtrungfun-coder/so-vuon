import { router } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { useRef, useState } from "react";
import { Alert, View } from "react-native";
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
  Row,
  Screen,
  S,
  person,
  F,
} from "../../../../../src/ui";

type Mode = "day" | "kg";
type Draft = { qty?: string; rate?: string };
const digits = (v: string) => v.replace(/\D/g, "").slice(0, 9);
const grouped = (v: string) => (v ? money(Number(v)).slice(0, -1) : "");
const CHOICES = [
  { value: 1, label: "1 công" },
  { value: 0.5, label: "½ công" },
];

export default function AttendanceScreen() {
  const db = useSQLiteContext();
  // Có worker: chỉ chấm cho riêng người đó
  const { sid, fid, worker } = useIds();
  const [date, setDate] = useState<string>();
  const [picked, setPicked] = useState<Mode>();
  const [drafts, setDrafts] = useState<Record<number, Draft>>({});
  const [common, setCommon] = useState<string>();
  const [name, setName] = useState<string | null>(null);
  const saving = useRef(false);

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

  const workers = worker
    ? data.workers.filter((w) => w.id === worker)
    : data.workers;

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
  const worked = workers.map(view).filter((v) => v.amount > 0);
  const totalQty = worked.reduce((s, v) => s + v.amount, 0);
  const total = worked.reduce(
    (s, v) => s + pay({ qty: v.amount, rate: v.rate }),
    0,
  );
  const allOneDay = () =>
    setDrafts(
      Object.fromEntries(
        workers.map((w) => [w.id, { ...drafts[w.id], qty: "1" }]),
      ),
    );

  async function addWorker() {
    if (!name?.trim()) return Alert.alert("Nhập tên người làm");
    await db.runAsync("INSERT INTO employees (name) VALUES (?)", name.trim());
    setName(null);
    reload();
  }

  async function save() {
    const { season, day } = data!;
    if (day < season.start_date || day > (season.end_date ?? today())) {
      return Alert.alert(
        "Ngày không hợp lệ",
        `Bạn chọn ${showDate(day)}. Mùa vụ này nhận ngày từ ${showDate(season.start_date)} đến ${showDate(season.end_date ?? today())}.`,
      );
    }
    // Gõ sai số kg thì báo, không được hiểu là nghỉ rồi xoá dữ liệu
    const invalid = workers.find((w) => {
      const text = view(w).qty.replace(",", ".");
      return text !== "" && !Number.isFinite(Number(text));
    });
    if (invalid) return Alert.alert("Số kg không hợp lệ", invalid.name);
    // Chỉ tính người có số liệu khác với bản đã lưu, không tính việc bấm qua lại
    const changed = workers.filter((w) => {
      const v = view(w);
      return (
        v.amount !== (v.old?.qty ?? 0) ||
        (v.amount > 0 && v.rate !== v.old?.rate)
      );
    });
    if (changed.length === 0) return Alert.alert("Chưa có gì thay đổi");
    const missing = changed.find(
      (w) => view(w).amount > 0 && !(view(w).rate > 0),
    );
    if (missing) return Alert.alert("Chưa có đơn giá", missing.name);
    if (saving.current) return; // chống bấm Lưu hai lần
    saving.current = true;
    try {
      await write(changed, day);
    } catch (e) {
      saving.current = false;
      Alert.alert("Chưa lưu được", String(e));
    }
  }

  async function write(changed: Worker[], day: string) {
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
    flash(`Đã cập nhật chấm công ${changed.length} người`);
    router.back();
  }

  return (
    <Screen
      title="Chấm công"
      sub={
        worker ? (
          <>
            {person(workers[0]?.name ?? "", F.body)}, {data.season.name}
          </>
        ) : (
          data.season.name
        )
      }>
      <View style={{ flexDirection: "row", gap: S.ms }}>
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
          setCommon(undefined); // giá vừa gõ chỉ dành cho ngày trước đó
        }}
      />
      {!worker && mode === "kg" && (
        <Field
          label="Giá mỗi kg (đồng)"
          keyboardType="number-pad"
          value={grouped(price)}
          onChangeText={(v) => setCommon(digits(v))}
        />
      )}
      {/* {name === null ? (
        <Btn add label={<>＋ {person("Công", F.button)}</>} onPress={() => setName("")} />
      ) : (
        <>
          <Field
            label="Tên Công"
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
      )} */}
      {mode === "day" && !worker && workers.length > 0 && (
        <Btn add label="＋ 1 công cho mọi người" onPress={allOneDay} />
      )}
      {workers.map((w) => {
        const v = view(w);
        return (
          <Group
            key={w.id}
            title={person(w.name, F.groupTitle)}
            total={pay({ qty: v.amount, rate: v.rate })}>
            <GroupItem>
              <View style={{ padding: S.lg, gap: S.sm }}>
                {mode === "day" ? (
                  <>
                    <View style={{ flexDirection: "row", gap: S.sm }}>
                      {CHOICES.map((c) => (
                        <View key={c.value} style={{ flex: 1 }}>
                          <Btn
                            label={c.label}
                            color={v.amount === c.value ? C.coffee : undefined}
                            // Bấm lại nút đang chọn là tắt, tức nghỉ
                            onPress={() =>
                              edit(w.id, {
                                qty: String(v.amount === c.value ? 0 : c.value),
                              })
                            }
                          />
                        </View>
                      ))}
                    </View>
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
                {!worker && (
                  <Btn
                    link
                    label="Xem thông tin về Công"
                    center
                    onPress={() =>
                      router.push(
                        `/season/${sid}/farm/${fid}/work?worker=${w.id}`,
                      )
                    }
                  />
                )}
              </View>
            </GroupItem>
          </Group>
        );
      })}
      {!worker && (
        <Group title="Tổng quan">
          <Row
            label="Người đi làm"
            value={`${worked.length} / ${workers.length}`}
          />
          <Row
            label={mode === "day" ? "Tổng số công" : "Tổng số kg"}
            value={String(totalQty)}
          />
          <Row label="Tổng tiền công" amount={total} />
        </Group>
      )}
      <Btn
        label={
          !worker && worked.length > 0
            ? `Lưu chấm công (${worked.length} người)`
            : "Lưu chấm công"
        }
        color={C.coffee}
        big
        onPress={save}
      />
    </Screen>
  );
}
