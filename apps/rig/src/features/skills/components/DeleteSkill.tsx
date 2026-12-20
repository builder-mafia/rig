import * as Dialog from '@radix-ui/react-dialog';
import { useMutation } from '@tanstack/react-query';
import { useText } from '@/lib/translations';
import type { DocumentSession, Documents } from '../skillDocumentSession';
import { notify } from './Controls';

export function DeleteSkill({
  documents,
  session,
  close,
  onDeleted,
}: {
  documents: Documents;
  session: DocumentSession;
  close: () => void;
  onDeleted: () => void;
}) {
  const t = useText();
  const remove = useMutation({
    networkMode: 'always',
    mutationFn: () => documents.trash(session),
    onSuccess: () => {
      onDeleted();
      notify(t('스킬을 휴지통으로 옮겼어요.', 'Skill moved to Trash.'));
    },
  });
  return (
    <Dialog.Root
      open
      onOpenChange={open => {
        if (!open && !remove.isPending) close();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className='veil' />
        <Dialog.Content
          className='dialog delete skill-delete'
          aria-busy={remove.isPending}
        >
          <Dialog.Title>
            {t('스킬을 삭제할까요?', 'Delete this skill?')}
          </Dialog.Title>
          <Dialog.Description>
            {t('', 'Move the ')}
            <strong>{session.name}</strong>
            {t(
              ' 폴더와 안에 있는 모든 파일을 휴지통으로 옮겨요.',
              ' folder and all its files to the Trash.',
            )}
          </Dialog.Description>
          {remove.isError && (
            <p role='alert'>
              {session.getStatus() === 'conflict'
                ? t(
                    '파일이 바뀌었어요. 다시 불러온 뒤 삭제해 주세요.',
                    'The file changed. Reload it before deleting.',
                  )
                : t(
                    '휴지통으로 옮기지 못했어요. 저장 상태와 폴더 권한을 확인해 주세요.',
                    'Couldn’t move the skill to Trash. Check your edits and folder permissions.',
                  )}
            </p>
          )}
          <div className='buttons'>
            <Dialog.Close disabled={remove.isPending}>
              {t('취소', 'Cancel')}
            </Dialog.Close>
            <button
              type='button'
              disabled={remove.isPending}
              onClick={() => remove.mutate()}
            >
              {remove.isPending
                ? t('삭제 중', 'Deleting')
                : t('삭제', 'Delete')}
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
