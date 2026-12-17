import * as Dialog from '@radix-ui/react-dialog';
import { invoke, isTauri } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { useContext, useEffect, useState } from 'react';
import { Language, useText } from '@/lib/translations';
import type { Documents } from '@/features/skills/skillDocumentSession';

export function DocumentLifecycle({ documents }: { documents: Documents }) {
  const locale = useContext(Language);
  const t = useText();
  const [drafts, setDrafts] = useState<{ name: string; content: string }[]>([]);
  useEffect(() => {
    const blur = () => void documents.flushAll();
    const beforeUnload = (event: BeforeUnloadEvent) => {
      if (documents.hasPending()) {
        event.preventDefault();
        blur();
      }
    };
    window.addEventListener('blur', blur);
    window.addEventListener('beforeunload', beforeUnload);
    let cancelled = false;
    const ready = isTauri()
      ? listen('prepare-quit', async () => {
          if (cancelled) return;
          if (await documents.flushAll()) {
            await invoke('finish_quit', { quit: true });
          } else {
            // A skill may even have disappeared from the sidebar. Keep the draft
            // accessible here until the user explicitly chooses how to proceed.
            setDrafts(documents.drafts());
            await invoke('finish_quit', { quit: false });
          }
        }).then(unlisten => {
          if (!cancelled) void invoke('editor_ready', { locale });
          return unlisten;
        })
      : null;
    return () => {
      cancelled = true;
      void ready?.then(unlisten => unlisten());
      window.removeEventListener('blur', blur);
      window.removeEventListener('beforeunload', beforeUnload);
    };
  }, [documents, locale]);

  if (!drafts.length) return null;
  return (
    <Dialog.Root
      open
      onOpenChange={open => {
        if (!open) setDrafts([]);
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className='veil' />
        <Dialog.Content className='dialog delete unsaved'>
          <Dialog.Title>
            {t('아직 저장하지 못한 스킬이 있어요', 'Some changes are unsaved')}
          </Dialog.Title>
          <Dialog.Description>
            {t(
              '지금 종료하면 아래 내용이 사라져요. 필요한 내용을 복사하거나 취소하고 파일을 확인해 주세요.',
              'Quitting will discard these changes. Copy any text you need or cancel to review the files.',
            )}
          </Dialog.Description>
          <div className='drafts'>
            {drafts.map(draft => (
              <label key={draft.name}>
                {draft.name}
                <textarea
                  readOnly
                  value={draft.content}
                  onFocus={e => e.currentTarget.select()}
                />
              </label>
            ))}
          </div>
          <div className='buttons'>
            <Dialog.Close>{t('취소', 'Cancel')}</Dialog.Close>
            <button onClick={() => void invoke('finish_quit', { quit: true })}>
              {t('그냥 종료', 'Discard')}
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
