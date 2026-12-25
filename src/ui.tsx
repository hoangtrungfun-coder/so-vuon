import DateTimePicker, {
  DateTimePickerAndroid,
} from "@react-native-community/datetimepicker";
import { router, useFocusEffect } from "expo-router";
import { ReactNode, useCallback, useState } from "react";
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
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { money, parse, showDate, showWhen, toDay, toMinute } from "./format";

export const C = {
  coffee: "#7A5236",
  green: "#2F5D3A",
  chi: "#9A3B1F",
  thu: "#1F5F8B",
  ink: "#1D2A1F",
  soft: "#4D5A4F",
  line: "#C9D3C6",
  bg: "#F1F4EE",
};

let pending = "";
/** Thông báo sẽ hiện ở màn hình được mở tiếp theo */
export const flash = (message: string) => {
  pending = message;
};

const signed = (n: number, color?: string, noSign?: boolean) =>
  `${noSign ? "" : n > 0 && color === C.chi ? "−" : n > 0 && color === C.thu ? "+" : ""}${money(n)}`;

export function Screen({
  title,
  sub,
  back = true,
  onRename,
  children,
}: {
  title: string;
  sub?: string;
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
        {back && <Btn label="← Quay lại" small onPress={() => router.back()} />}
        {draft === null ? (
          <View>
            <View
              style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
              <Text style={[s.title, { flex: 1 }]}>{title}</Text>
              {!!onRename && (
                <Btn
                  link
                  color={C.thu}
                  label="Sửa"
                  onPress={() => setDraft(title)}
                />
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
  label: string;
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
        big && { minHeight: 84 },
        small && { minHeight: 44, alignSelf: "flex-start" },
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
          small && { fontSize: 16 },
          !link && color && { color: "#fff" },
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
  <View style={{ gap: 6 }}>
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
  children,
}: {
  label?: string;
  at?: string;
  sub?: string;
  amount?: number;
  /** Hiện chữ thay cho số tiền */
  value?: string;
  color?: string;
  /** Không thêm dấu +/− trước số tiền */
  noSign?: boolean;
  onPress?: () => void;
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
      <Text style={[s.rowText, { fontWeight: "700", color: color ?? C.ink }]}>
        {value ?? signed(amount, color, noSign)}
      </Text>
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
  title: string;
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
          !!action && { alignItems: "center", paddingVertical: 4 },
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
      <View style={{ gap: 8 }}>
        <Btn
          label={`${label}: ${showDate(value.slice(0, 10))}`}
          onPress={() => setOpen(!open)}
        />
        {open && (
          <View
            style={{ backgroundColor: "#fff", borderRadius: 14, padding: 8 }}>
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
    <View style={{ flexDirection: "row", gap: 12 }}>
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

const s = StyleSheet.create({
  body: { padding: 20, gap: 12, flexGrow: 1 },
  title: { fontSize: 28, fontWeight: "700", color: C.ink },
  sub: { fontSize: 16, color: C.soft },
  btn: {
    minHeight: 60,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: C.line,
    backgroundColor: "#fff",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  cancel: {
    flex: 1,
    minHeight: 60,
    alignItems: "center",
    justifyContent: "center",
  },
  btnText: {
    fontSize: 19,
    fontWeight: "600",
    color: C.ink,
    textAlign: "center",
  },
  btnAdd: { borderStyle: "dashed", borderColor: C.coffee },
  toast: {
    position: "absolute",
    left: 20,
    right: 20,
    bottom: 32,
    padding: 16,
    borderRadius: 14,
    backgroundColor: C.ink,
  },
  toastText: {
    color: "#fff",
    fontSize: 17,
    fontWeight: "600",
    textAlign: "center",
  },
  btnLink: {
    minHeight: 44,
    alignSelf: "flex-start",
    backgroundColor: "transparent",
    borderWidth: 0,
    paddingHorizontal: 0,
    paddingVertical: 4,
  },

  btnLinkText: {
    fontSize: 16,
    fontWeight: "500",
    color: C.thu,
  },
  input: {
    minHeight: 56,
    borderWidth: 2,
    borderColor: C.line,
    borderRadius: 12,
    backgroundColor: "#fff",
    fontSize: 20,
    paddingHorizontal: 12,
    color: C.ink,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 14,
  },
  rowText: { fontSize: 17, color: C.ink, fontWeight: "500" },
  group: {
    marginTop: 14,
    borderWidth: 2,
    borderColor: C.line,
    borderRadius: 14,
    backgroundColor: "#fff",
    overflow: "hidden",
  },
  groupHead: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 12,
    padding: 14,
    backgroundColor: "#E1E8DC",
  },
  groupTitle: { flex: 1, fontSize: 19, fontWeight: "700", color: C.ink },
  groupItem: { borderTopWidth: 1, borderColor: C.line },
  time: { fontSize: 13, fontStyle: "italic", color: C.soft },
});
