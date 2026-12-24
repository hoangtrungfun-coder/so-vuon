import { Text } from "react-native";
import { getSeasons, getTx, useIds, useQuery } from "../../../src/db";
import { C, Group, GroupItem, Row, Screen } from "../../../src/ui";

export default function Labor() {
  const { sid, farm, worker } = useIds();
  const [data] = useQuery(
    async (d) => ({
      season: (await getSeasons(d)).find((s) => s.id === sid),
      list: await getTx(d, sid, farm),
    }),
    [sid, farm],
  );
  if (!data) return null;
  const items = data.list.filter((t) => t.employee_id === worker);
  const name = items[0]?.employee ?? "";
  const sum = items.reduce((s, t) => s + t.amount, 0);
  return (
    <Screen
      title={name ? `Công: ${name}` : "Chi tiết công"}
      sub={data.season?.name}>
      {items.length === 0 ? (
        <Text style={{ fontSize: 16 }}>Chưa có khoản công nào.</Text>
      ) : (
        <Group title="Tổng chi công" total={sum} color={C.chi}>
          {items.map((t) => (
            <GroupItem key={t.id}>
              <Row
                at={t.occurred_at}
                sub={[farm ? null : t.farm, t.note].filter(Boolean).join("\n")}
                amount={t.amount}
                color={C.chi}
              />
            </GroupItem>
          ))}
        </Group>
      )}
    </Screen>
  );
}
