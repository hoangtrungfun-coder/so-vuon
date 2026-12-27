import { router } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { Alert, Share, Text } from "react-native";
import {
  Attendance,
  getSeasons,
  getTx,
  pay,
  split,
  useIds,
  useQuery,
  Worker,
} from "../../../../../src/db";
import { money, showDate, showWhen } from "../../../../../src/format";
import {
  F,
  flash,
  Btn,
  C,
  Group,
  GroupItem,
  Row,
  Screen,
  Icon,
} from "../../../../../src/ui";

/** Công của một người tại vườn đang xem trong mùa vụ */
export default function Work() {
  const { sid, fid, worker } = useIds();
  const db = useSQLiteContext();
  const [data, reload] = useQuery(
    async (d) => ({
      season: (await getSeasons(d)).find((s) => s.id === sid),
      person: await d.getFirstAsync<Worker>(
        "SELECT * FROM employees WHERE id=?",
        worker!,
      ),
      farm: await d.getFirstAsync<{ name: string }>(
        "SELECT name FROM farms WHERE id=?",
        fid,
      ),
      labor: await d.getFirstAsync<{ id: number }>(
        "SELECT id FROM categories WHERE is_labor=1",
      ),
      days: await d.getAllAsync<Attendance>(
        `SELECT a.*, f.name AS farm FROM attendance a JOIN farms f ON f.id = a.farm_id
       WHERE a.season_id=? AND a.employee_id=? AND a.farm_id=? ORDER BY a.work_date DESC`,
        sid,
        worker!,
        fid,
      ),
      paid: (await getTx(d, sid, fid)).filter((t) => t.employee_id === worker),
    }),
    [sid, fid, worker],
  );
  if (!data) return null;

  const sum = (type: "day" | "kg") =>
    data.days.filter((a) => a.type === type).reduce((s, a) => s + a.qty, 0);
  const earned = data.days.reduce((s, a) => s + pay(a), 0);
  const paid = data.paid.reduce((s, t) => s + t.amount, 0);
  const due = earned - paid;
  const { settled, advance } = split(earned, paid);

  async function remove() {
    // Kiểm tra mọi mùa vụ và mọi vườn
    const used = await db.getFirstAsync(
      `SELECT 1 FROM attendance WHERE employee_id=?
       UNION SELECT 1 FROM transactions WHERE employee_id=? LIMIT 1`,
      worker!,
      worker!,
    );
    if (used) return Alert.alert("Công đã có dữ liệu, không thể xoá.");
    await db.runAsync("DELETE FROM employees WHERE id=?", worker!);
    flash("Đã xoá công");
    router.back();
  }

  // Tin nhắn chữ để gửi qua Zalo, SMS... cho người làm đối chiếu
  function send() {
    const lines = [
      `Bảng công của ${data!.person?.name}`,
      `${data!.season?.name}, vườn ${data!.farm?.name}`,
      "",
      ...[...data!.days]
        .reverse()
        .map(
          (a) =>
            `${showDate(a.work_date)}: ${a.qty} ${a.type === "day" ? "công" : "kg"} × ${money(a.rate)} = ${money(pay(a))}`,
        ),
      "",
      `Tiền công: ${money(earned)}`,
      ...[...data!.paid]
        .reverse()
        .map(
          (t) =>
            `Ngày ${showDate(t.occurred_at.slice(0, 10))} đưa: ${money(t.amount)}`,
        ),
      `Đã trả công: ${money(settled)}`,
      ...(advance > 0 ? [`Đã ứng: ${money(advance)}`] : []),
      `Còn phải trả: ${money(Math.max(due, 0))}`,
    ];
    Share.share({ message: lines.join("\n") });
  }

  return (
    <Screen
      onRename={async (value) => {
        if (!value) {
          Alert.alert("Nhập tên Công");
          return false;
        }
        await db.runAsync(
          "UPDATE employees SET name=? WHERE id=?",
          value,
          worker!,
        );
        reload();
        return true;
      }}
      icon={<Icon name="worker" size={F.title} />}
      title={data.person?.name ?? ""}
      sub={data.season?.name}>
      <Group title="Tổng kết">
        <Row
          label={`Tiền công (${sum("day")} công, ${sum("kg")} kg)`}
          amount={earned}
        />
        <Row label="Đã trả" amount={settled} color={C.chi} />
        {advance > 0 && <Row label="Đã ứng" amount={advance} color={C.chi} />}
        <Row
          label="Còn phải trả"
          amount={Math.max(due, 0)}
          color={C.green}
          onAmountPress={
            due > 0 && data.labor
              ? () =>
                  router.push(
                    `/season/${sid}/farm/${fid}/entry?cat=${data.labor!.id}&worker=${worker}&amount=${due}&from=due`,
                  )
              : undefined
          }
        />
      </Group>

      {!!data.labor && (
        <Btn
          label="Trả / ứng công"
          color={C.chi}
          big
          onPress={() =>
            router.push(
              `/season/${sid}/farm/${fid}/entry?cat=${data.labor!.id}&worker=${worker}&from=work`,
            )
          }
        />
      )}

      <Btn
        label="Chấm công"
        color={C.coffee}
        onPress={() =>
          router.push(`/season/${sid}/farm/${fid}/attendance?worker=${worker}`)
        }
      />

      <Btn label="Gửi bảng công" onPress={send} />
      {data.days.length === 0 && (
        <Text style={{ fontSize: F.body }}>Chưa chấm công ngày nào.</Text>
      )}
      {data.days.length > 0 && (
        <Group title="Ngày công">
          {data.days.map((a) => (
            <GroupItem key={a.id}>
              <Row
                label={showWhen(a.work_date)}
                amount={pay(a)}
                sub={`${a.type === "day" ? `${a.qty} công` : `${a.qty} kg`} × ${money(a.rate)}`}
              />
            </GroupItem>
          ))}
        </Group>
      )}
      {data.paid.length > 0 && (
        <Group title="Đã trả">
          {data.paid.map((t) => (
            <GroupItem key={t.id}>
              <Row
                label={showWhen(t.occurred_at)}
                amount={t.amount}
                color={C.chi}
                sub={t.note ?? undefined}
              />
            </GroupItem>
          ))}
        </Group>
      )}

      <Btn label="Xoá Công" danger onPress={remove} />
    </Screen>
  );
}
