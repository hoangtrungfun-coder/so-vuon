import { router } from "expo-router";
import { Text } from "react-native";
import {
  Farm,
  getSeasons,
  getWorkSummary,
  unpaid,
  useIds,
  useQuery,
} from "../../../src/db";
import { F, C, Group, GroupItem, Row, Screen, farmName } from "../../../src/ui";

/** Công chưa trả của cả mùa vụ, gom theo vườn */
export default function WorkDue() {
  const { sid } = useIds();
  const [data] = useQuery(
    async (d) => {
      const farms = await d.getAllAsync<Farm>(
        "SELECT id, name FROM farms ORDER BY id",
      );
      const list = [];
      for (const f of farms) {
        list.push({ ...f, due: unpaid(await getWorkSummary(d, sid, f.id)) });
      }
      return {
        season: (await getSeasons(d)).find((s) => s.id === sid),
        farms: list.filter((f) => f.due > 0),
      };
    },
    [sid],
  );
  if (!data) return null;
  const total = data.farms.reduce((s, f) => s + f.due, 0);
  return (
    <Screen title="Công chưa trả" sub={data.season?.name}>
      <Row label="Tổng cộng" amount={total} color={C.green} />
      {data.farms.length === 0 && (
        <Text style={{ fontSize: F.body }}>Không còn nợ công.</Text>
      )}
      {data.farms.map((f) => (
        <Group key={f.id} title={farmName(f.name, F.groupTitle)}>
          <GroupItem>
            <Row
              label="Chi tiết ›"
              amount={f.due}
              color={C.green}
              onPress={() =>
                router.push(`/season/${sid}/farm/${f.id}/work-detail?type=due`)
              }
            />
          </GroupItem>
        </Group>
      ))}
    </Screen>
  );
}
