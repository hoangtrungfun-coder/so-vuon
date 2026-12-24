import { router } from "expo-router";
import { Text, View } from "react-native";
import { getSeasons, getTx, useIds, useQuery } from "../../../src/db";
import {
  Btn,
  C,
  Group,
  groupBy,
  GroupItem,
  Row,
  Screen,
} from "../../../src/ui";

export default function Detail() {
  const { sid, farm, type } = useIds();
  const [data] = useQuery(
    async (d) => ({
      season: (await getSeasons(d)).find((s) => s.id === sid),
      list: await getTx(d, sid, farm),
    }),
    [sid, farm],
  );
  if (!data) return null;
  const income = type === "income";
  const color = income ? C.thu : C.chi;
  const items = data.list.filter((t) => t.type === type);
  const sum = items.reduce((s, t) => s + t.amount, 0);
  const title = income ? "Chi tiết thu" : "Chi tiết chi";
  const subtitle = [farm ? items[0]?.farm : null, data.season?.name]
    .filter(Boolean)
    .join(", ");
  return (
    <Screen title={title} sub={subtitle}>
      <Row
        label={income ? "Tổng thu" : "Tổng chi"}
        amount={sum}
        color={color}
      />
      {items.length === 0 && (
        <Text style={{ fontSize: 16 }}>Chưa có khoản nào trong mùa này.</Text>
      )}
      {/* Báo cáo mùa vụ: gom theo vườn */}
      {!farm &&
        groupBy(
          items,
          (t) => t.farm_id,
          (t) => t.farm,
        ).map((g) => (
          <Group key={g.id} title={g.name} total={g.total} color={color}>
            <View style={{ padding: 10 }}>
              <Btn
                label="Chi tiết"
                link
                color={C.thu}
                onPress={() =>
                  router.push(`/season/${sid}/detail?type=${type}&farm=${g.id}`)
                }
              />
            </View>
          </Group>
        ))}
      {/* Một vườn: gom theo loại khoản */}
      {!!farm &&
        groupBy(
          items,
          (t) => t.category_id,
          (t) => t.category,
        ).map((g) => (
          <Group key={g.id} title={g.name} total={g.total} color={color}>
            {g.items.some((t) => t.employee_id !== null)
              ? groupBy(
                  g.items,
                  (t) => t.employee_id!,
                  (t) => t.employee ?? "",
                ).map((w) => (
                  <GroupItem key={w.id}>
                    <Row label={w.name} amount={w.total} color={color}>
                      <Btn
                        link
                        color={C.thu}
                        label="Xem chi tiết"
                        onPress={() =>
                          router.push(
                            `/season/${sid}/labor?worker=${w.id}${farm ? `&farm=${farm}` : ""}`,
                          )
                        }
                      />
                    </Row>
                  </GroupItem>
                ))
              : g.items.map((t) => (
                  <GroupItem key={t.id}>
                    <Row
                      at={t.occurred_at}
                      sub={[farm ? null : t.farm, t.note]
                        .filter(Boolean)
                        .join("\n")}
                      amount={t.amount}
                      color={color}
                    />
                  </GroupItem>
                ))}
          </Group>
        ))}
    </Screen>
  );
}
