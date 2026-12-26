import { router } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { useState } from "react";
import { Alert } from "react-native";
import {
  checkSeasonDates,
  Farm,
  getSeasons,
  getTx,
  getWorkSummary,
  totals,
  unpaid,
  useIds,
  useQuery,
} from "../../../src/db";
import { today } from "../../../src/format";
import {
  Actions,
  Btn,
  C,
  confirm,
  DateField,
  Field,
  Group,
  Row,
  Screen,
  farmName,
  F,
} from "../../../src/ui";

export default function Farms() {
  const db = useSQLiteContext();
  const { sid } = useIds();
  const [data, reload] = useQuery(
    async (d) => {
      const farms = await d.getAllAsync<Farm>(
        "SELECT id, name FROM farms ORDER BY id",
      );
      // Cộng nợ công từng vườn, giống số ở trang vườn
      let due = 0;
      for (const f of farms) due += unpaid(await getWorkSummary(d, sid, f.id));
      return {
        season: (await getSeasons(d)).find((s) => s.id === sid),
        farms,
        sum: totals(await getTx(d, sid)),
        due,
      };
    },
    [sid],
  );
  const [name, setName] = useState<string | null>(null);
  const [edit, setEdit] = useState<{
    start: string;
    end: string | null;
    ending: boolean;
  } | null>(null);
  const season = data?.season;
  if (!data || !season) return null;

  async function addFarm() {
    if (!name?.trim()) return Alert.alert("Nhập tên vườn");
    await db.runAsync("INSERT INTO farms (name) VALUES (?)", name.trim());
    setName(null);
    reload();
  }

  async function saveDates() {
    const { start, end, ending } = edit!;
    const error = await checkSeasonDates(db, start, end, sid);
    if (error) return Alert.alert("Chưa lưu được", error);
    const write = async () => {
      await db.runAsync(
        "UPDATE seasons SET start_date=?, end_date=? WHERE id=?",
        start,
        end,
        sid,
      );
      setEdit(null);
      if (ending) router.dismissTo("/");
      else reload();
    };
    if (ending)
      confirm("Kết thúc mùa vụ?", "Áp dụng cho tất cả các vườn.", write);
    else await write();
  }

  return (
    <Screen
      title={season.name}
      onRename={async (value) => {
        // Để trống để quay về tên tự động
        await db.runAsync(
          "UPDATE seasons SET name=? WHERE id=?",
          value || null,
          sid,
        );
        reload();
        return true;
      }}
      sub={
        season.end_date ? "Đã kết thúc, chọn vườn" : "Đang diễn ra, chọn vườn"
      }
      // back={false}
    >
      {data.farms.map((f) => (
        <Btn
          key={f.id}
          label={farmName(f.name, F.button)}
          color={C.coffee}
          big
          onPress={() => router.push(`/season/${sid}/farm/${f.id}`)}
        />
      ))}

      {name === null ? (
        <Btn add label="＋ Thêm vườn" onPress={() => setName("")} />
      ) : (
        <>
          <Field
            label="Tên vườn mới"
            value={name}
            onChangeText={setName}
            autoFocus
          />
          <Actions
            label="Lưu vườn"
            onConfirm={addFarm}
            onCancel={() => setName(null)}
          />
        </>
      )}

      <Group title="Tổng quan">
        <Row
          label="Tổng chi ›"
          amount={data.sum.expense}
          color={C.chi}
          onPress={() => router.push(`/season/${sid}/detail?type=expense`)}
        />
        <Row
          label="Tổng thu ›"
          amount={data.sum.income}
          color={C.thu}
          onPress={() => router.push(`/season/${sid}/detail?type=income`)}
        />
        <Row label="Chênh lệch" amount={data.sum.balance} color={C.coffee} />
        <Row
          label="Công chưa trả ›"
          amount={data.due}
          color={C.green}
          onPress={() => router.push(`/season/${sid}/work-due`)}
        />
      </Group>

      {/* <Btn
        label="Báo cáo mùa vụ"
        onPress={() => router.push(`/season/${sid}/report`)}
      /> */}
      {/* <Btn label="Danh sách mùa vụ" onPress={() => router.dismissTo("/")} /> */}
      {edit ? (
        <>
          <DateField
            label="Ngày bắt đầu"
            value={edit.start}
            onChange={(start) => setEdit({ ...edit, start })}
          />
          {edit.end && (
            <DateField
              label="Ngày kết thúc"
              value={edit.end}
              onChange={(end) => setEdit({ ...edit, end })}
            />
          )}
          <Actions
            label={edit.ending ? "Xác nhận kết thúc" : "Lưu ngày"}
            onConfirm={saveDates}
            onCancel={() => setEdit(null)}
          />
        </>
      ) : (
        <>
          <Btn
            label="Đổi ngày mùa vụ"
            onPress={() =>
              setEdit({
                start: season.start_date,
                end: season.end_date,
                ending: false,
              })
            }
          />
          {!season.end_date && (
            <Btn
              label="Kết thúc mùa vụ"
              danger
              onPress={() =>
                setEdit({
                  start: season.start_date,
                  end: today(),
                  ending: true,
                })
              }
            />
          )}
        </>
      )}
    </Screen>
  );
}
