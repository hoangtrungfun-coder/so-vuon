# Sổ Vườn Cà Phê

Cần Node.js LTS; Xcode (iOS) hoặc Android Studio (Android).

```bash
npm install
npx expo run:ios       # hoặc: npx expo run:android
npm run typecheck
```

- `app/`: các màn hình (Expo Router). `src/`: dữ liệu, định dạng, thành phần giao diện.
- `schema.sql` là bản tham khảo; app dùng `src/schema.ts`. Đổi schema thì tăng `user_version` và viết migration trong `src/db.ts`.

Đã có: mùa vụ, vườn, thu chi, chi công, lịch sử, báo cáo.
Chưa có: sao lưu, khôi phục (bước 5).
# so-vuon
# so-vuon
