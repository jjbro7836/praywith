import { router } from 'expo-router';
import { useState } from 'react';

import { SingleInputForm } from '../components/FormModal';
import { createGroup, useGroups } from '../lib/groups';
import { t } from '../lib/i18n';

/** 그룹 만들기 → 만든 뒤 그룹 화면으로 이동해 바로 초대할 수 있게 */
export default function NewGroupScreen() {
  const { refresh } = useGroups();
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    const trimmed = name.trim();
    if (!trimmed || saving) return;
    setSaving(true);
    setError(null);
    const { group, error: createError } = await createGroup(trimmed);
    setSaving(false);
    if (createError || !group) {
      setError(`${t.postError}\n(${createError?.message ?? ''})`);
      return;
    }
    await refresh();
    router.replace({ pathname: '/group/[id]', params: { id: group.id } });
  };

  return (
    <SingleInputForm
      label={t.groupName}
      value={name}
      onChangeText={setName}
      buttonLabel={saving ? t.saving : t.create}
      onSubmit={submit}
      disabled={!name.trim() || saving}
      error={error}
      inputProps={{ placeholder: t.groupNamePlaceholder, maxLength: 50 }}
    />
  );
}
