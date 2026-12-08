import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';

import { SingleInputForm } from '../components/FormModal';
import { joinGroup, normalizeCode, useGroups } from '../lib/groups';
import { t } from '../lib/i18n';

/**
 * 초대 코드로 그룹 참여. praywith://join?code=ABC123 링크로 열면 코드가 미리 채워지고 바로 참여함.
 */
export default function JoinScreen() {
  const params = useLocalSearchParams<{ code?: string }>();
  const { refresh } = useGroups();
  const [code, setCode] = useState(params.code ? normalizeCode(params.code) : '');
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const autoTried = useRef(false);

  const valid = normalizeCode(code).length === 6;

  const submit = async () => {
    if (!valid || joining) return;
    setJoining(true);
    setError(null);
    const { group, error: joinError } = await joinGroup(code);
    setJoining(false);
    if (joinError || !group) {
      setError(joinError?.message.includes('invalid invite code') ? t.invalidCode : `${t.postError}\n(${joinError?.message ?? ''})`);
      return;
    }
    await refresh();
    router.replace({ pathname: '/group/[id]', params: { id: group.id } });
  };

  // 링크로 들어왔으면 한 번 자동으로 참여 시도
  useEffect(() => {
    if (params.code && valid && !autoTried.current) {
      autoTried.current = true;
      submit();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <SingleInputForm
      label={t.inviteCode}
      hint={t.joinHint}
      value={code}
      onChangeText={(v) => setCode(normalizeCode(v))}
      buttonLabel={joining ? t.saving : t.join}
      onSubmit={submit}
      disabled={!valid || joining}
      error={error}
      inputProps={{
        placeholder: t.inviteCodePlaceholder,
        maxLength: 6,
        autoCapitalize: 'characters',
        autoCorrect: false,
      }}
    />
  );
}
