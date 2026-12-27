import { router } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { Alert, Text, View } from "react-native";
import {
  getWorkSummary,
  unpaid,
  getSeasons,
  getTx,
  setSetting,
  totals,
  useIds,
  useQuery,
} from "../../../../../src/db";
import {
  F,
  Btn,
  C,
  Group,
  GroupItem,
  Row,
  Screen,
  person,
  Icon,
  S,
} from "../../../../../src/ui";

export default function FarmHome() {
  const { sid, fid } = useIds();
  const db = useSQLiteContext();
  const [data, reload] = useQuery(
    async (d) => {
      const season = (await getSeasons(d)).find((s) => s.id === sid);
      // Chỉ nhớ vườn của mùa đang mở
      if (season && !season.end_date)
        await setSetting(d, "last_farm_id", String(fid));
      return {
        season,
        farm: await d.getFirstAsync<{ name: string }>(
          "SELECT name FROM farms WHERE id=?",
          fid,
        ),
        list: await getTx(d, sid, fid),
        unpaid: unpaid(await getWorkSummary(d, sid, fid)),
      };
    },
    [sid, fid],
  );
  if (!data) return null;
  const sum = totals(data.list);
  const base = `/season/${sid}/farm/${fid}` as const;
  return (
    <Screen
      icon={<Icon name="farm" size={F.title} />}
      title={data.farm?.name ?? ""}
      sub={data.season?.name}
      onRename={async (value) => {
        if (!value) {
          Alert.alert("Nhập tên vườn");
          return false;
        }
        await db.runAsync("UPDATE farms SET name=? WHERE id=?", value, fid);
        reload();
        return true;
      }}>
      <Btn
        big
        label={person("Công", F.button)}
        onPress={() => router.push(`${base}/work-report`)}
      />
      <View style={{ flexDirection: "row", gap: S.md }}>
        <View style={{ flex: 1 }}>
          <Btn
            big
            label="－ Chi"
            color={C.chi}
            onPress={() => router.push(`${base}/pick?type=expense`)}
          />
        </View>
        <View style={{ flex: 1 }}>
          <Btn
            big
            label="＋ Thu"
            color={C.thu}
            onPress={() => router.push(`${base}/pick?type=income`)}
          />
        </View>
      </View>

      {/* <Btn
        label="Báo cáo vườn"
        onPress={() => router.push(`/season/${sid}/report?farm=${fid}`)}
      /> */}
      {/* <Btn
        label="Lịch sử thu chi"
        onPress={() => router.push(`${base}/history`)}
      /> */}

      <Group title="Tổng quan">
        <Row
          label="Tổng chi ›"
          amount={sum.expense}
          color={C.chi}
          onPress={() =>
            router.push(`/season/${sid}/detail?type=expense&farm=${fid}`)
          }
        />
        <Row
          label="Tổng thu ›"
          amount={sum.income}
          color={C.thu}
          onPress={() =>
            router.push(`/season/${sid}/detail?type=income&farm=${fid}`)
          }
        />
        <Row label="Chênh lệch" amount={sum.balance} color={C.coffee} />
        <Row
          label="Công chưa trả ›"
          amount={data.unpaid}
          color={C.green}
          onPress={() => router.push(`${base}/work-detail?type=due`)}
        />
      </Group>

      {data.list.length > 0 && (
        <View
          style={{
            flexDirection: "row",
            justifyContent: "space-between",
            alignItems: "center",
          }}>
          <Text
            style={{ fontSize: F.heading, fontWeight: "700", color: C.ink }}>
            Gần đây
          </Text>
          <Btn
            link
            label="Xem tất cả"
            onPress={() => router.push(`${base}/history`)}
          />
        </View>
      )}
      {data.list.slice(0, 5).map((t) => (
        <Row
          key={t.id}
          label={
            t.employee ? (
              <>
                {t.category}: {person(t.employee)}
              </>
            ) : (
              t.category
            )
          }
          at={t.occurred_at}
          amount={t.amount}
          color={t.type === "income" ? C.thu : C.chi}
          onPress={() => router.push(`${base}/entry?tx=${t.id}`)}
        />
      ))}
    </Screen>
  );
}
