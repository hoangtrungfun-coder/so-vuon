import { router } from "expo-router";
import { useState } from "react";
import { Text } from "react-native";
import { getTx, useIds, useQuery } from "../../../../../src/db";
import { plain, showDate } from "../../../../../src/format";
import { F, Btn, C, Field, Row, Screen, person } from "../../../../../src/ui";

const FILTERS = [
  ["", "Tất cả"],
  ["income", "Chỉ thu"],
  ["expense", "Chỉ chi"],
];

export default function History() {
  const { sid, fid } = useIds();
  const [list] = useQuery((d) => getTx(d, sid, fid), [sid, fid]);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState(0);
  const key = plain(search.trim());
  const shown = list?.filter(
    (t) =>
      (!FILTERS[filter][0] || t.type === FILTERS[filter][0]) &&
      plain(
        [
          t.category,
          t.employee,
          t.note,
          t.occurred_at,
          showDate(t.occurred_at),
          showDate(t.occurred_at).replace(/-/g, "/"),
        ].join(" "),
      ).includes(key),
  );
  return (
    <Screen title="Lịch sử thu chi">
      <Field
        label="Tìm theo khoản, tên, ghi chú, ngày"
        value={search}
        onChangeText={setSearch}
      />
      <Btn
        label={`Đang xem: ${FILTERS[filter][1]}`}
        onPress={() => setFilter((filter + 1) % FILTERS.length)}
      />
      {shown?.length === 0 && (
        <Text style={{ fontSize: F.body }}>Không có khoản nào.</Text>
      )}
      {shown?.map((t) => (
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
          sub={t.note ?? undefined}
          amount={t.amount}
          color={t.type === "income" ? C.thu : C.chi}
          onPress={() =>
            router.push(`/season/${sid}/farm/${fid}/entry?tx=${t.id}`)
          }
        />
      ))}
    </Screen>
  );
}
