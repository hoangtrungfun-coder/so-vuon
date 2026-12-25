import { router } from "expo-router";
import { Text, View } from "react-native";
import {
  getSeasons,
  getWorkSummary,
  unpaid,
  useIds,
  useQuery,
} from "../../../../../src/db";
import { Btn, C, Group, GroupItem, Row, Screen } from "../../../../../src/ui";

export default function WorkReport() {
  const { sid, fid } = useIds();
  const [data] = useQuery(
    async (d) => ({
      season: (await getSeasons(d)).find((s) => s.id === sid),
      farm: await d.getFirstAsync<{ name: string }>(
        "SELECT name FROM farms WHERE id=?",
        fid,
      ),
      list: await getWorkSummary(d, sid, fid),
    }),
    [sid, fid],
  );
  if (!data) return null;
  const base = `/season/${sid}/farm/${fid}` as const;
  const earned = data.list.reduce((s, w) => s + w.earned, 0);
  const paid = data.list.reduce((s, w) => s + w.paid, 0);
  const advanced = data.list.reduce((s, w) => s + Math.max(-w.due, 0), 0);

  return (
    <Screen
      title="Báo cáo công"
      sub={`${data.farm?.name}, ${data.season?.name}`}>
      <Btn
        add
        big
        label="＋ Chấm công mới"
        onPress={() => router.push(`${base}/attendance`)}
      />
      <Group title="Tổng quan">
        <Row
          label="Tiền công ›"
          amount={earned}
          onPress={() => router.push(`${base}/work-detail?type=earned`)}
        />
        <Row
          label="Đã trả ›"
          amount={paid}
          color={C.chi}
          onPress={() => router.push(`${base}/work-detail?type=paid`)}
        />
        {advanced > 0 && (
          <Row
            label="↳ Đã ứng ›"
            amount={advanced}
            color={C.chi}
            noSign
            onPress={() => router.push(`${base}/work-detail?type=advance`)}
          />
        )}
        <Row
          label="Còn phải trả ›"
          amount={unpaid(data.list)}
          color={C.green}
          onPress={() => router.push(`${base}/work-detail?type=due`)}
        />
      </Group>
      {data.list.length === 0 && (
        <Text style={{ fontSize: 16 }}>Chưa chấm công ngày nào.</Text>
      )}
      {data.list.map((w) => (
        <Group key={w.id} title={w.name}>
          <GroupItem>
            <Row
              label={w.due < 0 ? "Đã ứng" : "Còn phải trả"}
              sub={[w.days > 0 && `${w.days} công`, w.kg > 0 && `${w.kg} kg`]
                .filter(Boolean)
                .join(", ")}
              amount={Math.abs(w.due)}
              color={w.due < 0 ? C.chi : C.green}
              noSign
            />
            <View style={{ paddingHorizontal: 14, marginTop: -15 }}>
              <Btn
                link
                center
                color={C.thu}
                label="Xem chi tiết"
                onPress={() => router.push(`${base}/work?worker=${w.id}`)}
              />
            </View>
          </GroupItem>
        </Group>
      ))}
    </Screen>
  );
}
