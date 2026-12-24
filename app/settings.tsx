import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { Alert } from 'react-native';
import { Farm, useQuery } from '../src/db';
import { Btn, Field, Screen } from '../src/ui';

export default function Settings() {
  const db = useSQLiteContext();
  const [farms, reload] = useQuery((d) => d.getAllAsync<Farm>('SELECT id, name FROM farms ORDER BY id'));
  const [edits, setEdits] = useState<Record<number, string>>({});

  async function save() {
    for (const [id, name] of Object.entries(edits)) {
      if (name.trim()) await db.runAsync('UPDATE farms SET name=? WHERE id=?', name.trim(), Number(id));
    }
    setEdits({});
    reload();
    Alert.alert('Đã lưu');
  }

  return (
    <Screen title="Cài đặt">
      {farms?.map((f) => (
        <Field key={f.id} label="Tên vườn" value={edits[f.id] ?? f.name} onChangeText={(v) => setEdits({ ...edits, [f.id]: v })} />
      ))}
      <Btn label="Lưu tên vườn" onPress={save} />
    </Screen>
  );
}
