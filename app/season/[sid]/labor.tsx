import { Text } from "react-native";
import { getSeasons, getTx, useIds, useQuery } from "../../../src/db";
import {
  F,
  C,
  Group,
  GroupItem,
  Row,
  Screen,
  Icon,
  farmName,
} from "../../../src/ui";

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
      icon={name ? <Icon name="worker" size={F.title} /> : null}
      title={name || "Chi tiết công"}
      sub={data.season?.name}>
      {items.length === 0 ? (
        <Text style={{ fontSize: F.body }}>Chưa có khoản công nào.</Text>
      ) : (
        <Group title="Tổng chi công" total={sum} color={C.chi}>
          {items.map((t) => (
            <GroupItem key={t.id}>
              <Row
                at={t.occurred_at}
                sub={
                  farm ? (
                    (t.note ?? undefined)
                  ) : (
                    <>
                      {farmName(t.farm, F.body)}
                      {t.note ? `\n${t.note}` : ""}
                    </>
                  )
                }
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
