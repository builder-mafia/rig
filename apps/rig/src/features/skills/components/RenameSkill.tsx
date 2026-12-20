import * as Dialog from '@radix-ui/react-dialog';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { useText } from '@/lib/translations';
import { codeOf } from '../api';
import { draftName } from '../newSkillDraft';
import type { DocumentSession, Documents } from '../skillDocumentSession';
import { notify } from './Controls';

export function RenameSkill({
  session,
  documents,
  close,
  select,
}: {
  session: DocumentSession;
  documents: Documents;
  close: () => void;
  select: (name: string) => void;
}) {
  const t = useText();
  const [value, setValue] = useState(session.name);
  const valid = draftName('---\nname: ' + value + '\n---') === value;
  const change = useMutation({
    networkMode: 'always',
    mutationFn: (name: string) => documents.rename(session, name),
    onSuccess: (_, name) => {
      select(name);
      notify(t('스킬 이름을 변경했어요.', 'Skill renamed.'));
    },
  });
  const busy = change.isPending;
  const error = codeOf(change.error);
  return (
    <Dialog.Root
      open
      onOpenChange={open => {
        if (!open && !busy) close();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className='veil' />
        <Dialog.Content className='dialog rename-skill' aria-busy={busy}>
          <Dialog.Title>{t('스킬 이름 변경', 'Rename skill')}</Dialog.Title>
          <form
            onSubmit={e => {
              e.preventDefault();
              if (valid && !busy && value !== session.name)
                change.mutate(value);
            }}
          >
            <input
              autoCapitalize='off'
              spellCheck={false}
              aria-label={t('새 스킬 이름', 'New skill name')}
              disabled={busy}
              value={value}
              onFocus={e => e.target.select()}
              onChange={e => {
                change.reset();
                setValue(e.target.value);
              }}
            />
            <Dialog.Description>
              {t(
                '폴더 이름과 SKILL.md의 name이 함께 바뀌어요.',
                'Updates the folder name and the name in SKILL.md.',
              )}
            </Dialog.Description>
            {(!valid || change.isError) && (
              <p role='alert'>
                {!valid
                  ? t(
                      '이름은 소문자, 한글, 숫자, 붙임표로 64자까지 쓸 수 있어요.',
                      'Use up to 64 lowercase letters, numbers and hyphens.',
                    )
                  : error === 'exists'
                    ? t(
                        '이미 사용한 이름이에요. 다른 이름을 입력해 주세요.',
                        'That name is in use. Try another.',
                      )
                    : error === 'frontmatter'
                      ? t(
                          'SKILL.md의 맨 위 이름과 구분선을 확인해 주세요.',
                          'Check the name and delimiters in the SKILL.md header.',
                        )
                      : t(
                          '이름을 바꾸지 못했어요. 저장 상태와 폴더 권한을 확인해 주세요.',
                          'Couldn’t rename. Check saved changes and folder permissions.',
                        )}
              </p>
            )}
            <div className='buttons'>
              <Dialog.Close type='button' disabled={busy}>
                {t('취소', 'Cancel')}
              </Dialog.Close>
              <button
                disabled={!valid || busy || value === session.name}
                type='submit'
              >
                {t('변경', 'Rename')}
              </button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
