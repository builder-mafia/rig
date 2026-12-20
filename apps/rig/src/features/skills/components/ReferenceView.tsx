import * as Dialog from '@radix-ui/react-dialog';
import { useMutation, useQuery } from '@tanstack/react-query';
import { convertFileSrc } from '@tauri-apps/api/core';
import { type ReactNode, useState } from 'react';
import { useText } from '@/lib/translations';
import { api, basename, parentPath, type SkillFile } from '../api';
import type { DocumentSession, Documents } from '../skillDocumentSession';
import { useSkillDocument, useStatus } from '../useSkillDocument';
import { Icon, KeyButton, Message, notify } from './Controls';
import { SaveStatus } from './DocumentBar';
import { SkillDocumentEditor } from './SkillDocumentEditor';

export function fileIcon(entry: SkillFile) {
  return entry.kind === 'image'
    ? 'picture'
    : entry.kind === 'video'
      ? 'movie'
      : 'code';
}

function Media({ name, file }: { name: string; file: SkillFile }) {
  const t = useText();
  const [failed, setFailed] = useState(false);
  const src = useQuery({
    queryKey: ['media', name, file.path, file.stamp],
    queryFn: async () =>
      convertFileSrc(await api.media(name, file.path)) +
      '?v=' +
      encodeURIComponent(file.stamp),
  });
  if (src.isError || failed)
    return (
      <Message
        retry={() => {
          setFailed(false);
          void src.refetch();
        }}
      >
        {t(
          '미리볼 수 없어요. 파일과 형식을 확인해 주세요.',
          'Can’t preview this file. Check its format.',
        )}
      </Message>
    );
  if (!src.data) return <Message>{t('불러오는 중…', 'Loading…')}</Message>;
  return (
    <div className='media-view'>
      {file.kind === 'image' ? (
        // Local asset URLs are served by Tauri, outside Next's image optimizer.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          alt={basename(file.path)}
          src={src.data}
          onError={() => setFailed(true)}
        />
      ) : (
        // biome-ignore lint/a11y/useMediaCaption: The local video supplies its own tracks.
        <video
          aria-label={basename(file.path)}
          controls
          playsInline
          preload='metadata'
          src={src.data}
          onError={() => setFailed(true)}
        />
      )}
    </div>
  );
}

function TextFile({
  session,
  stamp,
}: {
  session: DocumentSession;
  stamp: string;
}) {
  const t = useText();
  const ready = useSkillDocument(session, stamp);
  const status = useStatus(session);
  if (!ready)
    return status === 'loadError' ? (
      <Message retry={() => session.load(stamp)}>
        {t(
          '파일을 열 수 없어요. 4MB 이하의 UTF-8 텍스트를 지원해요.',
          'Couldn’t open file. Use UTF-8 text up to 4 MB.',
        )}
      </Message>
    ) : (
      <Message>{t('불러오는 중…', 'Loading…')}</Message>
    );
  return <SkillDocumentEditor session={session} />;
}

export function ReferenceView({
  name,
  file,
  documents,
  onDeleted,
  children,
}: {
  name: string;
  file: SkillFile;
  documents: Documents;
  onDeleted: () => void;
  children: ReactNode;
}) {
  const t = useText();
  const [session] = useState(() =>
    file.kind === 'text' ? documents.get(name, file.path) : null,
  );
  const [deleting, setDeleting] = useState(false);
  const remove = useMutation({
    networkMode: 'always',
    mutationFn: () => documents.trashFile(name, file),
    onSuccess: () => {
      onDeleted();
      notify(t('파일을 휴지통으로 옮겼어요.', 'File moved to Trash.'));
    },
  });
  const folder = parentPath(file.path);
  return (
    <main className='reference'>
      <header className='toolbar' data-tauri-drag-region=''>
        <span className='file-title' title={file.path}>
          <Icon name={fileIcon(file)} />
          {folder && (
            <>
              <span className='folder-name'>{folder}</span>
              <Icon name='chev' size={12} />
            </>
          )}
          <span>{basename(file.path)}</span>
        </span>
        {session ? (
          <SaveStatus session={session} stamp={file.stamp} />
        ) : (
          <span className='status'>
            {file.size >= 1048576
              ? (file.size / 1048576).toFixed(1) + ' MB'
              : Math.ceil(file.size / 1024) + ' KB'}
          </span>
        )}
        <div className='tools'>
          <KeyButton
            icon='trash'
            label={t('파일 삭제', 'Delete file')}
            onClick={() => setDeleting(true)}
          />
        </div>
      </header>
      {session ? (
        <TextFile session={session} stamp={file.stamp} />
      ) : (
        <Media name={name} file={file} />
      )}
      {children}
      {deleting && (
        <Dialog.Root
          open
          onOpenChange={open => {
            if (!open && !remove.isPending) {
              setDeleting(false);
              remove.reset();
            }
          }}
        >
          <Dialog.Portal>
            <Dialog.Overlay className='veil' />
            <Dialog.Content className='dialog delete skill-delete'>
              <Dialog.Title>
                {t('파일을 삭제할까요?', 'Delete this file?')}
              </Dialog.Title>
              <Dialog.Description>
                <strong>{file.path}</strong>
                <br />
                {t(
                  '이 파일만 휴지통으로 옮겨요.',
                  'Only this file will move to Trash.',
                )}
              </Dialog.Description>
              {remove.isError && (
                <p role='alert'>
                  {t(
                    '삭제하지 못했어요. 파일이 바뀌었거나 저장되지 않은 내용이 있어요.',
                    'Couldn’t delete. Check for external changes or unsaved edits.',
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
                  {t('삭제', 'Delete')}
                </button>
              </div>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      )}
    </main>
  );
}
