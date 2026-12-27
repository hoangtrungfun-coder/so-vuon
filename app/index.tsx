import { router } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { useEffect, useState } from "react";
import { Alert } from "react-native";
import { needsBackup } from "../src/backup";
import { checkSeasonDates, getSeasons, useQuery } from "../src/db";
import { today } from "../src/format";
import { Actions, Btn, C, DateField, Screen } from "../src/ui";

let booted = false;

export default function Seasons() {
  const db = useSQLiteContext();
  const [seasons, reload] = useQuery(getSeasons);
  const [remind] = useQuery(needsBackup);
  const [start, setStart] = useState<string | null>(null);
  const [all, setAll] = useState(false);
  const open = seasons?.find((s) => !s.end_date);

  // Mở app khi đang có mùa: vào danh sách vườn, rồi vào vườn mở lần cuối
  useEffect(() => {
    if (!seasons || booted) return;
    booted = true;
    if (!open) return;
    router.push(`/season/${open.id}`);
    db.getFirstAsync<{ id: number }>(
      "SELECT f.id FROM settings s JOIN farms f ON f.id = CAST(s.value AS INTEGER) WHERE s.key = 'last_farm_id'",
    ).then((f) => f && router.push(`/season/${open.id}/farm/${f.id}`));
  }, [seasons]);

  async function begin() {
    const error = await checkSeasonDates(db, start!, null);
    if (error) return Alert.alert("Chưa bắt đầu được", error);
    const r = await db.runAsync(
      "INSERT INTO seasons (start_date) VALUES (?)",
      start!,
    );
    setStart(null);
    reload();
    router.push(`/season/${r.lastInsertRowId}`);
  }

  if (!seasons) return null;
  return (
    <Screen title="Sổ Vườn Cà Phê" back={false}>
      {remind && (
        <Btn
          label="⚠️ Nên sao lưu dữ liệu"
          onPress={() => router.push("/settings")}
        />
      )}
      {!open &&
        (start === null ? (
          <Btn
            label={`＋ Bắt đầu mùa vụ ${new Date().getFullYear()}`}
            color={C.coffee}
            big
            onPress={() => setStart(today())}
          />
        ) : (
          <>
            <DateField label="Ngày bắt đầu" value={start} onChange={setStart} />
            <Actions
              label="Xác nhận"
              onConfirm={begin}
              onCancel={() => setStart(null)}
            />
          </>
        ))}
      {(all ? seasons : seasons.slice(0, 5)).map((s) => (
        <Btn
          key={s.id}
          label={s.end_date ? s.name : `${s.name} (đang diễn ra)`}
          onPress={() => router.push(`/season/${s.id}`)}
        />
      ))}
      {!all && seasons.length > 5 && (
        <Btn label="Xem mùa cũ hơn" onPress={() => setAll(true)} />
      )}
      <Btn label="Cài đặt" onPress={() => router.push("/settings")} />
    </Screen>
  );
}
