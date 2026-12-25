import { router } from "expo-router";
import { Text, View } from "react-native";
import {
  Attendance,
  getSeasons,
  getTx,
  getWorkSummary,
  pay,
  useIds,
  useQuery,
} from "../../../../../src/db";
import { money } from "../../../../../src/format";
import { Btn, C, Group, GroupItem, Row, Screen } from "../../../../../src/ui";

const TITLES: Record<string, string> = {
  earned: "Tiền công",
  paid: "Đã trả",
  due: "Còn phải trả",
  advance: "Đã ứng",
};

export default function WorkDetail() {
  const { sid, fid, type = "earned" } = useIds();
  const [data] = useQuery(
    async (d) => ({
      season: (await getSeasons(d)).find((s) => s.id === sid),
      people: await getWorkSummary(d, sid, fid),
      days: await d.getAllAsync<Attendance>(
        "SELECT * FROM attendance WHERE season_id=? AND farm_id=? ORDER BY work_date DESC, id DESC",
        sid,
        fid,
      ),
      paid: await getTx(d, sid, fid),
    }),
    [sid, fid],
  );
  if (!data) return null;

  const amountOf = (w: (typeof data.people)[number]) =>
    type === "earned"
      ? w.earned
      : type === "paid"
        ? w.paid
        : type === "due"
          ? w.due
          : -w.due;
  const people = data.people
    .filter((w) => amountOf(w) > 0)
    .sort((a, b) => amountOf(b) - amountOf(a));
  const total = people.reduce((s, w) => s + amountOf(w), 0);

  return (
    <Screen title={TITLES[type]} sub={data.season?.name}>
      <Row label="Tổng cộng" amount={total} />
      {people.length === 0 && (
        <Text style={{ fontSize: 16 }}>Chưa có dữ liệu.</Text>
      )}
      {people.map((w) => (
        <Group key={w.id} title={w.name} total={amountOf(w)}>
          {type === "earned" &&
            data.days
              .filter((a) => a.employee_id === w.id)
              .map((a) => (
                <GroupItem key={a.id}>
                  <Row
                    at={a.work_date}
                    amount={pay(a)}
                    sub={`${a.qty} ${a.type === "day" ? "công" : "kg"} × ${money(a.rate)}`}
                  />
                </GroupItem>
              ))}
          {type === "paid" &&
            data.paid
              .filter((t) => t.employee_id === w.id)
              .map((t) => (
                <GroupItem key={t.id}>
                  <Row
                    at={t.occurred_at}
                    amount={t.amount}
                    sub={t.note ?? undefined}
                  />
                </GroupItem>
              ))}
          {(type === "due" || type === "advance") && (
            <GroupItem>
              <Row label="Tiền công" amount={w.earned} />
              <Row label="Đã trả" amount={w.paid} />
            </GroupItem>
          )}
          <GroupItem>
            <View style={{ padding: 10 }}>
              <Btn
                link
                color={C.coffee}
                label="Xem chi tiết"
                onPress={() =>
                  router.push(`/season/${sid}/farm/${fid}/work?worker=${w.id}`)
                }
              />
            </View>
          </GroupItem>
        </Group>
      ))}
    </Screen>
  );
}
