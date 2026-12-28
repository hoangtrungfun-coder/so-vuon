const p = (n: number) => String(n).padStart(2, "0");
export const toDay = (d: Date) =>
  `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
export const toMinute = (d: Date) =>
  `${toDay(d)}T${p(d.getHours())}:${p(d.getMinutes())}`;
export const today = () => toDay(new Date());
export const parse = (s: string) =>
  new Date(s.length === 10 ? `${s}T12:00:00` : `${s}:00`);
// export const showDate = (s: string) => {
//   const [day, time] = s.split("T");
//   const d = day.split("-").reverse().join("-");
//   return time ? `${time}, ${d}` : d;
// };

export const showDate = (s: string) => {
  const [day, time] = s.split("T");
  const [year, month, date] = day.split("-");
  // Chỉ hiện năm khi khác năm hiện tại
  const d =
    year === String(new Date().getFullYear())
      ? `${date}-${month}`
      : `${date}-${month}-${year}`;

  return time ? `${time}, ${d}` : d;
};

/** Ví dụ: 12:11, 24-12-2026 (Hôm nay) */
export const showWhen = (s: string) => {
  const days = Math.round(
    (parse(today()).getTime() - parse(s.slice(0, 10)).getTime()) / 86400000,
  );
  const ago =
    days === 0 ? "Hôm nay" : days === 1 ? "Hôm qua" : `${days} ngày trước`;
  const dayText = days < 7 ? ` (${ago})` : "";
  return `${showDate(s)} ${dayText}`;
};
export const money = (n: number) =>
  `${n < 0 ? "-" : ""}${String(Math.abs(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ".")}đ`;
/** Bỏ dấu để tìm kiếm tiếng Việt */
export const plain = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/gi, "d")
    .toLowerCase();

/** Tìm theo ngày: "24", "24-12", "24/12" hoặc "24/12/2026" */
export function matchDate(iso: string, query: string) {
  const parts = query
    .split(/[-/.\s]+/)
    .filter(Boolean)
    .map(Number);
  const [year, month, day] = iso.slice(0, 10).split("-").map(Number);
  const [d, m, y] = parts;
  return (
    parts.length === 0 ||
    (day === d &&
      (m === undefined || month === m) &&
      (y === undefined || year === y || year % 100 === y))
  );
}
