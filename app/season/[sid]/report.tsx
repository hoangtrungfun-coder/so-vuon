import { router } from "expo-router";
import { getSeasons, getTx, totals, useIds, useQuery } from "../../../src/db";
import { Btn, C, Row, Screen } from "../../../src/ui";

export default function Report() {
  const { sid, farm } = useIds();
  const [data] = useQuery(
    async (d) => ({
      season: (await getSeasons(d)).find((s) => s.id === sid),
      list: await getTx(d, sid, farm),
    }),
    [sid, farm],
  );
  if (!data) return null;
  const all = totals(data.list);
  const detail = (type: "income" | "expense") =>
    router.push(
      `/season/${sid}/detail?type=${type}${farm ? `&farm=${farm}` : ""}`,
    );
  return (
    <Screen
      title={farm ? "Báo cáo vườn" : "Báo cáo mùa vụ"}
      sub={data.season?.name}>
      <Row label="Tổng chi" amount={all.expense} color={C.chi}>
        <Btn
          link
          color={C.thu}
          label="Xem Chi tiết"
          onPress={() => detail("expense")}
        />
      </Row>

      <Row label="Tổng thu" amount={all.income} color={C.thu}>
        <Btn
          link
          color={C.thu}
          label="Xem Chi tiết"
          onPress={() => detail("income")}
        />
      </Row>

      <Row label="Chênh lệch" amount={all.balance} color={C.coffee} />
    </Screen>
  );
}
