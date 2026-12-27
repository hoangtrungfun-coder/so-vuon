import { router } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { useState } from "react";
import { Alert, Text } from "react-native";
import {
  getSeasons,
  getWorkSummary,
  unpaid,
  useIds,
  useQuery,
} from "../../../../../src/db";
import { plain } from "../../../../../src/format";
import {
  F,
  S,
  Actions,
  Field,
  Btn,
  C,
  Group,
  GroupItem,
  Row,
  Screen,
  person,
  farmName,
} from "../../../../../src/ui";

export default function WorkReport() {
  const { sid, fid } = useIds();
  const db = useSQLiteContext();
  const [name, setName] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [data, reload] = useQuery(
    async (d) => ({
      season: (await getSeasons(d)).find((s) => s.id === sid),
      farm: await d.getFirstAsync<{ name: string }>(
        "SELECT name FROM farms WHERE id=?",
        fid,
      ),
      list: await getWorkSummary(d, sid, fid),
      labor: await d.getFirstAsync<{ id: number }>(
        "SELECT id FROM categories WHERE is_labor=1",
      ),
    }),
    [sid, fid],
  );
  if (!data) return null;
  const days = data.list.reduce((s, w) => s + w.days, 0);
  const kg = data.list.reduce((s, w) => s + w.kg, 0);
  // Tìm không cần gõ dấu
  const key = plain(search.trim());
  const shown = data.list.filter((w) => plain(w.name).includes(key));
  async function addWorker() {
    if (!name?.trim()) return Alert.alert("Nhập tên Công");
    await db.runAsync("INSERT INTO employees (name) VALUES (?)", name.trim());
    setName(null);
    reload();
  }
  const base = `/season/${sid}/farm/${fid}` as const;
  const earned = data.list.reduce((s, w) => s + w.earned, 0);
  const paid = data.list.reduce((s, w) => s + w.settled, 0);
  const advanced = data.list.reduce((s, w) => s + w.advance, 0);

  return (
    <Screen
      title="Báo cáo Công"
      sub={
        <>
          {farmName(data.farm?.name ?? "", F.body)}, {data.season?.name}
        </>
      }>
      <Group title="Tổng quan">
        <Row
          label="Tổng số Công"
          value={String(data.list.filter((w) => w.days + w.kg > 0).length)}
        />
        {/* <Row
          label="Tổng số công"
          value={[`${days} công`, kg > 0 && `${kg} kg`]
            .filter(Boolean)
            .join(", ")}
        /> */}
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
            label="Đã ứng ›"
            amount={advanced}
            color={C.chi}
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

      <Btn
        label="Chấm công"
        color={C.coffee}
        big
        onPress={() => router.push(`${base}/attendance`)}
      />
      {name === null ? (
        <Btn
          add
          label={<>＋ {person("Công", F.button)}</>}
          onPress={() => setName("")}
        />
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
      )}

      {data.list.length === 0 && (
        <Text style={{ fontSize: F.body }}>Chưa có Công nào.</Text>
      )}
      {data.list.some((w) => w.due > 0) && (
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
      {data.list.length > 0 && (
        <Field
          placeholder="Tìm công theo Tên ..."
          value={search}
          onChangeText={setSearch}
          clearButtonMode="while-editing"
        />
      )}
      {data.list.length > 0 && shown.length === 0 && (
        <Text style={{ fontSize: F.body }}>Không tìm thấy.</Text>
      )}
      {shown.map((w) => (
        <Group
          key={w.id}
          title={person(w.name, F.groupTitle)}
          action={
            <Btn
              link
              label="Xem chi tiết"
              onPress={() => router.push(`${base}/work?worker=${w.id}`)}
            />
          }>
          <GroupItem>
            <Row label="Tiền công" amount={w.earned} />
          </GroupItem>
          <GroupItem>
            <Row label="Đã trả" amount={w.settled} color={C.chi} />
          </GroupItem>
          {w.advance > 0 && (
            <GroupItem>
              <Row label="Đã ứng" amount={w.advance} color={C.chi} />
            </GroupItem>
          )}
          <GroupItem>
            <Row
              label="Còn phải trả"
              amount={Math.max(w.due, 0)}
              color={C.green}
              onAmountPress={
                w.due > 0 && data.labor
                  ? () =>
                      router.push(
                        `${base}/entry?cat=${data.labor!.id}&worker=${w.id}&amount=${w.due}&from=due`,
                      )
                  : undefined
              }
            />
          </GroupItem>
        </Group>
      ))}
    </Screen>
  );
}
