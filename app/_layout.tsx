import { Stack } from "expo-router";
import { SQLiteProvider, type SQLiteDatabase } from "expo-sqlite";
import { StatusBar } from "expo-status-bar";
import { migrate } from "../src/db";
import { applyTheme, useTheme } from "../src/ui";

async function init(db: SQLiteDatabase) {
  await migrate(db);
  const saved = await db.getFirstAsync<{ value: string }>(
    "SELECT value FROM settings WHERE key = 'theme'",
  );
  applyTheme(saved?.value);
}

export default function Layout() {
  const theme = useTheme();
  return (
    <SQLiteProvider databaseName="sovuon.db" onInit={init}>
      <StatusBar style="dark" />
      {/* key đổi thì các màn hình vẽ lại theo màu mới */}
      <Stack key={theme} screenOptions={{ headerShown: false }} />
    </SQLiteProvider>
  );
}
