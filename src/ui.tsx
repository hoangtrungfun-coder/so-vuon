import Ionicons from "@expo/vector-icons/Ionicons";
import { useSQLiteContext } from "expo-sqlite";
import DateTimePicker, {
  DateTimePickerAndroid,
} from "@react-native-community/datetimepicker";
import { router, useFocusEffect } from "expo-router";
import { ReactNode, useCallback, useState, useSyncExternalStore } from "react";
import {
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  View,
  Modal,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { money, parse, showDate, showWhen, toDay, toMinute } from "./format";

/** Các bộ màu chọn được trong Cài đặt */
export const THEMES = {
  default: {
    name: "Mặc định",
    colors: {
      coffee: "#7A5236",
      green: "#1B6B5C",
      chi: "#B4501E",
      thu: "#15616D",
      ink: "#1D2A1F",
      soft: "#4D5A4F",
      line: "#DDE4DA",
      bg: "#F1F4EE",
      white: "#FFFFFF",
      silver: "#6E746F",
      headBg: "#E1E8DC",
      clear: "transparent",
    },
  },
  datReu: {
    name: "Đất và Rêu",
    colors: {
      coffee: "#846044",
      green: "#2F4A3A",
      chi: "#A46447",
      thu: "#6E7C61",
      ink: "#4C362D",
      soft: "#846044",
      line: "#E8E1D5",
      bg: "#EDE5D8",
      white: "#FFFFFF",
      silver: "#9B8D7A",
      headBg: "#F3EEE5",
      clear: "transparent",
    },
  },
  caPheDam: {
    name: "Cà Phê Đậm",
    colors: {
      coffee: "#4C362D",
      green: "#6E7C61",
      chi: "#A46447",
      thu: "#2F4A3A",
      ink: "#4C362D",
      soft: "#846044",
      line: "#E8E1D5",
      bg: "#E8E1D5",
      white: "#FFFFFF",
      silver: "#9B8D7A",
      headBg: "#F3EEE5",
      clear: "transparent",
    },
  },
  xanhRung: {
    name: "Xanh Rừng",
    colors: {
      coffee: "#2F4A3A",
      green: "#4C362D",
      chi: "#A76D5E",
      thu: "#6E7C61",
      ink: "#2F4A3A",
      soft: "#6E7C61",
      line: "#E8E1D5",
      bg: "#EDE5D8",
      white: "#FFFFFF",
      silver: "#9B8D7A",
      headBg: "#F3EEE5",
      clear: "transparent",
    },
  },
  kemSua: {
    name: "Kem Sữa",
    colors: {
      coffee: "#846044",
      green: "#2F4A3A",
      chi: "#A46447",
      thu: "#6E7C61",
      ink: "#4C362D",
      soft: "#846044",
      line: "#E8E1D5",
      bg: "#F7F3EC",
      white: "#FFFFFF",
      silver: "#9B8D7A",
      headBg: "#EDE5D8",
      clear: "transparent",
    },
  },
  datNung: {
    name: "Đất Nung",
    colors: {
      coffee: "#A46447",
      green: "#2F4A3A",
      chi: "#4C362D",
      thu: "#6E7C61",
      ink: "#4C362D",
      soft: "#846044",
      line: "#E8E1D5",
      bg: "#F7F3EC",
      white: "#FFFFFF",
      silver: "#9B8D7A",
      headBg: "#F3EEE5",
      clear: "transparent",
    },
  },
  reuNon: {
    name: "Rêu Non",
    colors: {
      coffee: "#6E7C61",
      green: "#4C362D",
      chi: "#A46447",
      thu: "#2F4A3A",
      ink: "#2F4A3A",
      soft: "#6E7C61",
      line: "#E8E1D5",
      bg: "#F7F3EC",
      white: "#FFFFFF",
      silver: "#9B8D7A",
      headBg: "#E8E1D5",
      clear: "transparent",
    },
  },
  kemCaPhe: {
    name: "Kem Cà Phê",
    colors: {
      coffee: "#4C362D",
      green: "#846044",
      chi: "#A46447",
      thu: "#2F4A3A",
      ink: "#4C362D",
      soft: "#846044",
      line: "#E8E1D5",
      bg: "#EDE5D8",
      white: "#FFFFFF",
      silver: "#9B8D7A",
      headBg: "#F3EEE5",
      clear: "transparent",
    },
  },
};
/** Biểu tượng đứng trước tên người làm và tên vườn */
type IconProps = { size: number; color: string };

/** Muốn đổi hay thêm icon thì chỉ sửa ở đây */
const ICONS = {
  worker: (p: IconProps) => <Ionicons name="person" {...p} />,
  farm: (p: IconProps) => <Text style={{ fontSize: p.size }}>🌳</Text>,
};
export type IconName = keyof typeof ICONS;

export function Icon({
  name,
  size = F.row,
  color = C.coffee,
}: {
  name: IconName;
  size?: number;
  color?: string;
}) {
  return ICONS[name]({ size, color });
}

/** Tên kèm icon; size nên bằng cỡ chữ của tên. Đặt bên trong <Text> */
const withIcon = (icon: IconName, name: string, size?: number) => (
  <>
    <Icon name={icon} size={size} /> {name}
  </>
);
export const person = (name: string, size?: number) =>
  withIcon("worker", name, size);
export const farmName = (name: string, size?: number) =>
  withIcon("farm", name, size);

export type ThemeId = keyof typeof THEMES;

/** Màu chung cho mọi bộ */
const SCRIM = "rgba(0,0,0,0.4)";

/** Màu đang dùng, thay đổi khi chọn bộ màu khác */
export const C: Record<
  keyof (typeof THEMES)["default"]["colors"] | "scrim",
  string
> = {
  ...THEMES.default.colors,
  scrim: SCRIM,
};

/** Cỡ chữ dùng chung */
export const F = {
  time: 14,
  hint: 14,
  body: 16,
  row: 16,
  heading: 18,
  button: 16,
  input: 16,
  title: 28,
  groupTitle: 17,
};

/** Khoảng cách: gap, padding, margin */
export const S = {
  xxs: 4,
  tiny: 5,
  xs: 6,
  sm: 8,
  ms: 10,
  md: 12,
  lg: 14,
  xl: 16,
  xxl: 20,
};
/** Bo góc */
export const R = { md: 12, lg: 14 };
/** Chiều cao nút và ô nhập */
export const H = { small: 44, input: 50, normal: 50, big: 66 };

let pending = "";
/** Thông báo sẽ hiện ở màn hình được mở tiếp theo */
export const flash = (message: string) => {
  pending = message;
};

const signed = (n: number, color?: string, noSign?: boolean) =>
  `${noSign ? "" : n > 0 && color === C.chi ? "−" : n > 0 && color === C.thu ? "+" : ""}${money(n)}`;

/** Chỉ dùng khi test: chọn bộ màu ngay trên đầu mỗi trang */
function ThemePicker() {
  const db = useSQLiteContext();
  const theme = useTheme();
  const [open, setOpen] = useState(false);
  const pick = async (id: ThemeId) => {
    setOpen(false);
    await db.runAsync(
      "INSERT OR REPLACE INTO settings VALUES ('theme', ?)",
      id,
    );
    applyTheme(id);
  };
  return (
    <>
      <Btn
        small
        label={`🎨 ${THEMES[theme].name}`}
        onPress={() => setOpen(true)}
      />
      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={() => setOpen(false)}>
        <Pressable
          style={{
            flex: 1,
            justifyContent: "center",
            padding: S.xxl,
            backgroundColor: C.scrim,
          }}
          onPress={() => setOpen(false)}>
          <View
            style={{
              backgroundColor: C.bg,
              borderRadius: R.lg,
              padding: S.md,
              gap: S.sm,
            }}>
            {(Object.keys(THEMES) as ThemeId[]).map((id) => {
              const { name, colors } = THEMES[id];
              return (
                <Pressable
                  key={id}
                  accessibilityRole="button"
                  onPress={() => pick(id)}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: S.sm,
                    minHeight: H.small,
                    paddingHorizontal: S.lg,
                    borderRadius: R.md,
                    backgroundColor: C.white,
                  }}>
                  <Text style={{ flex: 1, fontSize: F.row, color: C.ink }}>
                    {id === theme ? "✓ " : ""}
                    {name}
                  </Text>
                  {[colors.coffee, colors.chi, colors.thu, colors.bg].map(
                    (color, i) => (
                      <View
                        key={i}
                        style={{
                          width: F.input,
                          height: F.input,
                          borderRadius: R.md,
                          borderWidth: 1,
                          borderColor: C.line,
                          backgroundColor: color,
                        }}
                      />
                    ),
                  )}
                </Pressable>
              );
            })}
          </View>
        </Pressable>
      </Modal>
    </>
  );
}

export function Screen({
  title,
  icon,
  sub,
  back = true,
  onRename,
  children,
}: {
  title: string;
  /** Biểu tượng trước tiêu đề, không nằm trong tên khi sửa */
  icon?: ReactNode;
  sub?: ReactNode;
  back?: boolean;
  /** Có thì hiện liên kết "Sửa" cạnh tiêu đề. Trả về false nếu chưa lưu được */
  onRename?: (name: string) => Promise<boolean>;
  children: ReactNode;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const saveName = async () => {
    if (await onRename!(draft!.trim())) setDraft(null);
  };
  const [toast, setToast] = useState("");
  useFocusEffect(
    useCallback(() => {
      if (!pending) return;
      setToast(pending);
      pending = "";
      const timer = setTimeout(() => setToast(""), 3000);
      return () => {
        clearTimeout(timer);
        setToast("");
      };
    }, []),
  );
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
      <ScrollView
        contentContainerStyle={s.body}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets>
        <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
          <View>
            {back && (
              <Btn label="← Quay lại" small onPress={() => router.back()} />
            )}
          </View>
          {__DEV__ && <ThemePicker />}
        </View>
        {draft === null ? (
          <View>
            <View
              style={{ flexDirection: "row", alignItems: "center", gap: S.md }}>
              <Text style={[s.title, { flex: 1 }]}>
                {icon}
                {icon ? " " : ""}
                {title}
              </Text>
              {!!onRename && (
                <Btn link label="Sửa" onPress={() => setDraft(title)} />
              )}
            </View>
            {!!sub && <Text style={s.sub}>{sub}</Text>}
          </View>
        ) : (
          <>
            <Field
              label="Tên"
              value={draft}
              onChangeText={setDraft}
              autoFocus
            />
            <Actions
              label="Lưu"
              onConfirm={saveName}
              onCancel={() => setDraft(null)}
            />
          </>
        )}
        {children}
      </ScrollView>
      {!!toast && (
        <View
          style={s.toast}
          accessibilityLiveRegion="polite"
          pointerEvents="none">
          <Text style={s.toastText}>✓ {toast}</Text>
        </View>
      )}
    </SafeAreaView>
  );
}

export function Btn({
  label,
  onPress,
  color,
  big,
  small,
  danger,
  link,
  add,
  center,
}: {
  label: ReactNode;
  onPress: () => void;
  color?: string;
  big?: boolean;
  small?: boolean;
  danger?: boolean;
  link?: boolean;
  /** Nút tạo mới: viền xanh lá nét đứt */
  add?: boolean;
  /** Canh giữa nút liên kết */
  center?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole={link ? "link" : "button"}
      onPress={onPress}
      style={({ pressed }) => [
        s.btn,
        big && { minHeight: H.big },
        small && { minHeight: H.small, alignSelf: "flex-start" },
        !link &&
          color && {
            backgroundColor: color,
            borderColor: color,
          },
        link && s.btnLink,
        center && { alignSelf: "center" },
        add && s.btnAdd,
        pressed && { opacity: 0.7 },
      ]}>
      <Text
        style={[
          s.btnText,
          small && { fontSize: F.body },
          !link && color && { color: C.white },
          link && s.btnLinkText,
          link && color && { color },
          add && { color: C.coffee },
          danger && { color: C.chi },
        ]}>
        {label}
      </Text>
    </Pressable>
  );
}

export const Field = ({
  label,
  ...props
}: { label: string } & TextInputProps) => (
  <View style={{ gap: S.xs }}>
    <Text style={s.sub}>{label}</Text>
    <TextInput {...props} accessibilityLabel={label} style={s.input} />
  </View>
);

export function Row({
  label,
  at,
  sub,
  amount = 0,
  value,
  color,
  noSign,
  onPress,
  onAmountPress,
  children,
}: {
  label?: ReactNode;
  at?: string;
  sub?: ReactNode;
  amount?: number;
  /** Hiện chữ thay cho số tiền */
  value?: string;
  color?: string;
  /** Không thêm dấu +/− trước số tiền */
  noSign?: boolean;
  onPress?: () => void;
  /** Số tiền thành liên kết */
  onAmountPress?: () => void;
  children?: ReactNode;
}) {
  return (
    <Pressable style={s.row} onPress={onPress} disabled={!onPress}>
      <View style={{ flex: 1 }}>
        {!!label && <Text style={s.rowText}>{label}</Text>}
        {!!at && <Text style={s.time}>{showWhen(at)}</Text>}
        {!!sub && <Text style={s.sub}>{sub}</Text>}
        {children}
      </View>
      {onAmountPress ? (
        <Pressable
          accessibilityRole="link"
          onPress={onAmountPress}
          hitSlop={S.lg}>
          <Text
            style={[
              s.rowText,
              {
                fontWeight: "700",
                color: color ?? C.ink,
              },
            ]}>
            {value ?? signed(amount, color, noSign)} ›
          </Text>
        </Pressable>
      ) : (
        <Text style={[s.rowText, { fontWeight: "600", color: color ?? C.ink }]}>
          {value ?? signed(amount, color, noSign)}
        </Text>
      )}
    </Pressable>
  );
}

/** Gom theo khóa, nhóm nhiều tiền nhất ở trên */
export function groupBy<T extends { amount: number }>(
  list: T[],
  key: (t: T) => number,
  name: (t: T) => string,
) {
  const groups = new Map<
    number,
    { id: number; name: string; total: number; items: T[] }
  >();
  for (const t of list) {
    const g = groups.get(key(t)) ?? {
      id: key(t),
      name: name(t),
      total: 0,
      items: [],
    };
    g.total += t.amount;
    g.items.push(t);
    groups.set(g.id, g);
  }
  return [...groups.values()].sort((a, b) => b.total - a.total);
}

/** Khung cho một nhóm: tiêu đề có tổng tiền, các dòng cách nhau bằng đường kẻ */
export function Group({
  title,
  total,
  color,
  noSign,
  children,
  action,
}: {
  /** Nút nhỏ ở góc phải tiêu đề */
  action?: ReactNode;
  title: ReactNode;
  total?: number;
  color?: string;
  /** Không thêm dấu +/− trước số tiền */
  noSign?: boolean;
  children?: ReactNode;
}) {
  return (
    <View style={s.group}>
      <View
        style={[
          s.groupHead,
          !!action && { alignItems: "center", paddingVertical: S.xxs },
        ]}>
        <Text style={s.groupTitle}>{title}</Text>
        {!!total && (
          <Text style={[s.groupTitle, { flex: 0, color }]}>
            {signed(total, color, noSign)}
          </Text>
        )}
        {action}
      </View>
      {children}
    </View>
  );
}

export const GroupItem = ({ children }: { children: ReactNode }) => (
  <View style={s.groupItem}>{children}</View>
);

/** value: YYYY-MM-DD, hoặc YYYY-MM-DDTHH:MM khi withTime */
export function DateField({
  label,
  value,
  onChange,
  withTime,
  min,
  max,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  withTime?: boolean;
  /** YYYY-MM-DD, ngày ngoài khoảng này bị làm mờ */
  min?: string;
  max?: string;
}) {
  const range = {
    minimumDate: min ? new Date(`${min}T00:00:00`) : undefined,
    maximumDate: max ? new Date(`${max}T23:59:59`) : undefined,
  };
  const format = withTime ? toMinute : toDay;
  const [open, setOpen] = useState(false);
  if (Platform.OS === "ios") {
    return (
      <View style={{ gap: S.sm }}>
        <Btn
          label={`${label}: ${showDate(value.slice(0, 10))}`}
          onPress={() => setOpen(!open)}
        />
        {open && (
          <View
            style={{
              backgroundColor: C.white,
              borderRadius: R.lg,
              padding: S.sm,
            }}>
            <DateTimePicker
              value={parse(value)}
              {...range}
              mode="date"
              display="inline"
              themeVariant="light"
              accentColor={C.green}
              locale="vi-VN"
              onChange={(_, d) => {
                if (!d) return;
                onChange(format(d));
                setOpen(false);
              }}
            />
          </View>
        )}
        {withTime && (
          <View style={s.row}>
            <Text style={s.rowText}>Giờ</Text>
            <DateTimePicker
              value={parse(value)}
              mode="time"
              locale="vi-VN"
              onChange={(_, d) => d && onChange(format(d))}
            />
          </View>
        )}
      </View>
    );
  }
  const pick = (mode: "date" | "time", from: Date) =>
    DateTimePickerAndroid.open({
      value: from,
      mode,
      ...range,
      is24Hour: true,
      onChange: (e, d) => {
        if (e.type !== "set" || !d) return;
        onChange(format(d));
        if (withTime && mode === "date") pick("time", d);
      },
    });
  return (
    <Btn
      label={`${label}: ${showDate(value)}`}
      onPress={() => pick("date", parse(value))}
    />
  );
}

/** Huỷ (chữ xám) bên trái, xác nhận (xanh lá) bên phải */
export function Actions({
  label,
  onConfirm,
  onCancel,
}: {
  label: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <View style={{ flexDirection: "row", gap: S.md }}>
      <Pressable
        accessibilityRole="button"
        onPress={onCancel}
        style={({ pressed }) => [s.cancel, pressed && { opacity: 0.6 }]}>
        <Text style={[s.btnText, { color: C.soft }]}>Huỷ</Text>
      </Pressable>
      <View style={{ flex: 1 }}>
        <Btn label={label} color={C.coffee} onPress={onConfirm} />
      </View>
    </View>
  );
}

export const confirm = (title: string, message: string, ok: () => void) =>
  Alert.alert(title, message, [
    { text: "Không", style: "cancel" },
    { text: "Đồng ý", onPress: ok },
  ]);

let s = makeStyles();

function makeStyles() {
  return StyleSheet.create({
    body: { padding: S.xxl, gap: S.md, flexGrow: 1 },
    title: { fontSize: F.title, fontWeight: "700", color: C.ink },
    sub: { fontSize: F.body, color: C.soft },
    btn: {
      minHeight: H.normal,
      borderRadius: R.lg,
      borderWidth: 2,
      borderColor: C.line,
      backgroundColor: C.white,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: S.xl,
      paddingVertical: S.sm,
    },
    cancel: {
      flex: 1,
      minHeight: H.normal,
      alignItems: "center",
      justifyContent: "center",
    },
    btnText: {
      fontSize: F.button,
      fontWeight: "600",
      color: C.ink,
      textAlign: "center",
    },
    btnAdd: { borderStyle: "dashed", borderColor: C.coffee },
    toast: {
      position: "absolute",
      left: S.xxl,
      right: S.xxl,
      bottom: 32,
      padding: S.xl,
      borderRadius: R.lg,
      backgroundColor: C.ink,
    },
    toastText: {
      color: C.white,
      fontSize: F.row,
      fontWeight: "600",
      textAlign: "center",
    },
    btnLink: {
      minHeight: H.small,
      alignSelf: "flex-start",
      backgroundColor: C.clear,
      borderWidth: 0,
      paddingHorizontal: 0,
      paddingVertical: S.xxs,
    },

    btnLinkText: {
      fontSize: F.body,
      fontWeight: "500",
      color: C.coffee,
    },
    input: {
      minHeight: H.input,
      borderWidth: 2,
      borderColor: C.line,
      borderRadius: R.md,
      backgroundColor: C.white,
      fontSize: F.input,
      paddingHorizontal: S.md,
      color: C.ink,
    },
    row: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: S.md,
      backgroundColor: C.white,
      borderRadius: R.md,
      padding: S.lg,
    },
    rowText: { fontSize: F.row, color: C.ink, fontWeight: "500" },
    group: {
      marginTop: S.lg,
      borderWidth: 2,
      borderColor: C.line,
      borderRadius: R.lg,
      backgroundColor: C.white,
      overflow: "hidden",
    },
    groupHead: {
      flexDirection: "row",
      justifyContent: "space-between",
      gap: S.md,
      padding: S.lg,
      backgroundColor: C.headBg,
    },
    groupTitle: {
      flex: 1,
      fontSize: F.groupTitle,
      fontWeight: "700",
      color: C.ink,
    },
    groupItem: { borderTopWidth: 1, borderColor: C.line },
    time: { fontSize: F.time, fontStyle: "italic", color: C.soft },
  });
}

let themeId: ThemeId = "default";
const listeners = new Set<() => void>();

export function applyTheme(id?: string) {
  themeId = id && id in THEMES ? (id as ThemeId) : "default";
  Object.assign(C, THEMES[themeId].colors);
  s = makeStyles();
  listeners.forEach((notify) => notify());
}

export const useTheme = () =>
  useSyncExternalStore(
    (notify) => {
      listeners.add(notify);
      return () => {
        listeners.delete(notify);
      };
    },
    () => themeId,
  );
