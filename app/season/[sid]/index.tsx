import { router } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { useState } from "react";
import { Alert } from "react-native";
import {
  checkSeasonDates,
  Farm,
  getSeasons,
  useIds,
  useQuery,
} from "../../../src/db";
import { today } from "../../../src/format";
import { Btn, C, confirm, DateField, Field, Screen } from "../../../src/ui";

export default function Farms() {
  const db = useSQLiteContext();
  const { sid } = useIds();
  const [data, reload] = useQuery(
    async (d) => ({
      season: (await getSeasons(d)).find((s) => s.id === sid),
      farms: await d.getAllAsync<Farm>(
        "SELECT id, name FROM farms ORDER BY id",
      ),
    }),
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
      sub={
        season.end_date ? "Đã kết thúc, chọn vườn" : "Đang diễn ra, chọn vườn"
      }
      // back={false}
    >
      {data.farms.map((f) => (
        <Btn
          key={f.id}
          label={f.name}
          color={C.coffee}
          big
          onPress={() => router.push(`/season/${sid}/farm/${f.id}`)}
        />
      ))}

      {name === null ? (
        <Btn color={C.thu} label="＋ Thêm vườn" onPress={() => setName("")} />
      ) : (
        <>
          <Field
            label="Tên vườn mới"
            value={name}
            onChangeText={setName}
            autoFocus
          />
          <Btn label="Lưu vườn" color={C.coffee} onPress={addFarm} />
          <Btn label="Hủy" onPress={() => setName(null)} />
        </>
      )}

      <Btn
        label="Báo cáo mùa vụ"
        onPress={() => router.push(`/season/${sid}/report`)}
      />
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
          <Btn
            label={edit.ending ? "Xác nhận kết thúc" : "Lưu ngày"}
            color={C.coffee}
            onPress={saveDates}
          />
          <Btn label="Hủy" onPress={() => setEdit(null)} />
        </>
      ) : (
        <>
          {/* <Btn
            label="Đổi ngày mùa vụ"
            onPress={() =>
              setEdit({
                start: season.start_date,
                end: season.end_date,
                ending: false,
              })
            }
          /> */}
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
