import { type CSSProperties, useState } from 'react';
import { useText } from '@/lib/translations';
import { api, codeOf } from '../api';
import { draftName } from '../newSkillDraft';
import type { Documents } from '../skillDocumentSession';
import { Icon, notify } from './Controls';
import { SkillDocumentEditor } from './SkillDocumentEditor';

export function NewSkill({
  documents,
  select,
  close,
  setBusy,
  busy,
}: {
  documents: Documents;
  select: (name: string) => void;
  close: () => void;
  busy: boolean;
  setBusy: (busy: boolean) => void;
}) {
  const t = useText();
  const draft = documents.newSkill;
  const [error, setError] = useState<'name' | 'exists' | 'io'>();
  async function create() {
    const content = draft.getText();
    const name = draftName(content);
    if (!name) {
      setError('name');
      return;
    }
    setBusy(true);
    try {
      const file = await api.create(name, content);
      await documents.add(file, content);
      draft.clear();
      select(file.name);
      notify(t('스킬을 만들었어요.', 'Skill created.'));
    } catch (cause) {
      setError(codeOf(cause) === 'exists' ? 'exists' : 'io');
    } finally {
      setBusy(false);
    }
  }
  return (
    <main aria-busy={busy}>
      <header className='toolbar' data-tauri-drag-region=''>
        <span className='file-title'>
          <Icon name='file' />
          SKILL.md
        </span>
        <span className='status'>{t('새 스킬', 'New skill')}</span>
        <div className='buttons'>
          <button
            type='button'
            onClick={() => {
              draft.clear();
              close();
            }}
          >
            {t('취소', 'Cancel')}
          </button>
          <button type='button' onClick={create} disabled={busy}>
            {busy ? t('생성 중', 'Creating') : t('만들기', 'Create')}
          </button>
        </div>
      </header>
      {error && (
        <div className='draft-error' role='alert'>
          {error === 'name'
            ? t(
                'name에 한글, 영문 소문자, 숫자로 64자 이내의 이름을 써 주세요. 단어는 하이픈(-)으로 연결해요.',
                'Enter a name of up to 64 lowercase letters or digits. Use hyphens between words.',
              )
            : error === 'exists'
              ? t(
                  '같은 이름의 폴더가 있어요. 다른 이름을 입력해 주세요.',
                  'A folder with that name already exists. Choose another name.',
                )
              : t(
                  '스킬을 만들지 못했어요. 폴더 권한을 확인해 주세요.',
                  'Couldn’t create the skill. Check folder permissions.',
                )}
        </div>
      )}
      <div
        className='draft-editor'
        onInput={error ? () => setError(undefined) : undefined}
        style={
          {
            '--body-hint': JSON.stringify(
              t(
                '여기에 스킬 내용을 작성해 주세요.',
                'Write your skill instructions here.',
              ),
            ),
          } as CSSProperties
        }
      >
        <SkillDocumentEditor session={draft} />
      </div>
    </main>
  );
}
