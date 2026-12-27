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
import { money, showWhen } from "../../../../../src/format";
import {
  F,
  Btn,
  C,
  Group,
  GroupItem,
  Row,
  Screen,
  S,
  person,
} from "../../../../../src/ui";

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
      labor: await d.getFirstAsync<{ id: number }>(
        "SELECT id FROM categories WHERE is_labor=1",
      ),
    }),
    [sid, fid],
  );
  if (!data) return null;

  const amountOf = (w: (typeof data.people)[number]) =>
    type === "earned"
      ? w.earned
      : type === "paid"
        ? w.settled
        : type === "due"
          ? w.due
          : w.advance;
  const people = data.people
    .filter((w) => amountOf(w) > 0)
    .sort((a, b) => amountOf(b) - amountOf(a));
  const total = people.reduce((s, w) => s + amountOf(w), 0);
  // Dấu − chỉ dùng cho tiền đã trả
  const color =
    type === "paid" || type === "advance"
      ? C.chi
      : type === "due"
        ? C.green
        : undefined;
  const noSign = type !== "paid" && type !== "advance";

  return (
    <Screen title={TITLES[type]} sub={data.season?.name}>
      <Row label="Tổng cộng" amount={total} color={color} noSign={noSign} />
      {people.length === 0 && (
        <Text style={{ fontSize: F.body }}>Chưa có dữ liệu.</Text>
      )}
      {type === "due" && people.length > 0 && (
        <Text
          style={{
            fontSize: F.body,
            paddingTop: S.xl,
            fontStyle: "italic",
            color: C.green,
          }}>
          * Ấn vào số tiền còn phải trả để chi trả cho số tiền đó.
        </Text>
      )}
      {people.map((w) => (
        <Group
          key={w.id}
          title={person(w.name, F.groupTitle)}
          color={color}
          noSign={noSign}>
          {type === "earned" &&
            data.days
              .filter((a) => a.employee_id === w.id)
              .map((a) => (
                <GroupItem key={a.id}>
                  <Row
                    label={showWhen(a.work_date)}
                    amount={pay(a)}
                    sub={`${a.qty} ${a.type === "day" ? "công" : "kg"} × ${money(a.rate)}`}
                  />
                </GroupItem>
              ))}
          {type === "paid" && w.advance > 0 && (
            <GroupItem>
              {/* Các lần đưa tiền bên dưới gồm cả phần ứng */}
              <Row
                label="Đưa thêm, tính là ứng"
                amount={w.advance}
                color={C.chi}
              />
            </GroupItem>
          )}
          {type === "paid" &&
            data.paid
              .filter((t) => t.employee_id === w.id)
              .map((t) => (
                <GroupItem key={t.id}>
                  <Row
                    label={showWhen(t.occurred_at)}
                    amount={t.amount}
                    color={C.chi}
                    sub={t.note ?? undefined}
                  />
                </GroupItem>
              ))}
          {(type === "due" || type === "advance") && (
            <GroupItem>
              <Row label="Tiền công" amount={w.earned} />
              <Row label="Đã trả" amount={w.settled} color={C.chi} />
              {type === "advance" && (
                <Row label="Đã ứng" amount={w.advance} color={C.chi} />
              )}
              {type === "due" && data.labor && (
                <Row
                  label="Còn phải trả"
                  amount={w.due}
                  color={C.green}
                  onAmountPress={() =>
                    router.push(
                      `/season/${sid}/farm/${fid}/entry?cat=${data.labor!.id}&worker=${w.id}&amount=${w.due}&from=due`,
                    )
                  }
                />
              )}
            </GroupItem>
          )}
          <GroupItem>
            <View style={{ paddingHorizontal: S.lg, paddingVertical: S.tiny }}>
              <Btn
                link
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
