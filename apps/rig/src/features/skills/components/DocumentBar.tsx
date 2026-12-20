import * as Menu from '@radix-ui/react-dropdown-menu';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useText } from '@/lib/translations';
import { api } from '../api';
import type { DocumentSession } from '../skillDocumentSession';
import { useStatus } from '../useSkillDocument';
import { Icon, KeyButton, notify } from './Controls';

export function SaveStatus({
  session,
  stamp,
}: {
  session: DocumentSession;
  stamp: string;
}) {
  const t = useText();
  const status = useStatus(session);
  if (status === 'saveError')
    return (
      <button
        type='button'
        className='warning'
        onClick={() => void session.flush()}
      >
        {t('저장 실패 · 다시 시도', 'Save failed · Retry')}
      </button>
    );
  if (status === 'conflict')
    return (
      <button
        type='button'
        className='warning'
        onClick={() => {
          if (
            window.confirm(
              t(
                '저장하지 못한 편집 내용을 버리고 디스크에서 다시 불러올까요?',
                'Discard unsaved edits and reload the file from disk?',
              ),
            )
          )
            void session.load(stamp, true);
        }}
      >
        {t('파일이 바뀌었어요 · 다시 불러오기', 'File changed · Reload')}
      </button>
    );
  return (
    <output className='status'>
      {
        {
          clean: t('자동 저장됨', 'Saved'),
          dirty: t('편집 중', 'Editing'),
          saving: t('저장 중…', 'Saving…'),
          restoring: t('복원 중…', 'Restoring…'),
          historyError: t('저장됨 · 기록 실패', 'Saved · History failed'),
          loading: t('불러오는 중…', 'Loading…'),
          loadError: t('열지 못했어요', 'Could not open'),
        }[status]
      }
    </output>
  );
}

const names: Record<string, string> = {
  cursor: 'Cursor',
  vscode: 'Visual Studio Code',
  webstorm: 'WebStorm',
  zed: 'Zed',
};
function Actions({
  session,
  preview,
  onPreview,
  onDelete,
  onRename,
}: {
  session: DocumentSession;
  preview: boolean;
  onPreview: () => void;
  onDelete: () => void;
  onRename: () => void;
}) {
  const t = useText();
  const [apps, setApps] = useState(false);
  const editors = useQuery({
    queryKey: ['editors'],
    queryFn: api.editors,
    enabled: apps,
    staleTime: 300_000,
  });
  const open = async (editor: string) => {
    try {
      if (!(await session.flush())) return;
      await api.open(session.name, editor);
    } catch {
      notify(t('파일을 열지 못했어요.', 'Could not open file.'), false);
    }
  };
  const copy = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      notify(label);
    } catch {
      notify(t('복사하지 못했어요.', 'Could not copy.'), false);
    }
  };
  const share = () =>
    void copy(
      t(
        '아래 내용을 다음 경로의 SKILL.md로 저장해 주세요.',
        'Save the following SKILL.md here:',
      ) +
        ' ~/.agents/skills/' +
        session.name +
        '/SKILL.md\n\n' +
        session.getText(),
      t('설치 요청을 복사했어요.', 'Copied installation prompt.'),
    );
  return (
    <>
      <KeyButton
        icon='share'
        label={t('설치 요청 복사', 'Copy install prompt')}
        onClick={share}
      />
      <KeyButton
        icon={preview ? 'book-active' : 'book'}
        label={
          preview
            ? t('편집으로 돌아가기', 'Back to editor')
            : t('미리보기', 'Preview')
        }
        aria-pressed={preview}
        onClick={onPreview}
      />
      <Menu.Root>
        <Menu.Trigger asChild>
          <KeyButton icon='more' label={t('더보기', 'More')} />
        </Menu.Trigger>
        <Menu.Portal>
          <Menu.Content
            className='menu document-menu'
            sideOffset={8}
            align='end'
          >
            <Menu.Item
              onSelect={() =>
                void copy(
                  session.getText(),
                  t('마크다운을 복사했어요.', 'Copied Markdown.'),
                )
              }
            >
              <Icon name='clipboard' size={16} />
              {t('마크다운 복사', 'Copy Markdown')}
            </Menu.Item>
            <Menu.Item
              onSelect={() => {
                const path = session.path;
                if (path)
                  void copy(path, t('파일 경로를 복사했어요.', 'Copied path.'));
              }}
            >
              <Icon name='link' size={16} />
              {t('파일 경로 복사', 'Copy file path')}
            </Menu.Item>
            <Menu.Separator />
            <Menu.Item onSelect={() => void open('finder')}>
              <Icon name='folder-open' size={16} />
              {t('Finder에서 보기', 'Show in Finder')}
            </Menu.Item>
            <Menu.Sub open={apps} onOpenChange={setApps}>
              <Menu.SubTrigger>
                <Icon name='external' size={16} />
                {t('다른 앱에서 열기…', 'Open with…')}
                <span className='menu-chevron' aria-hidden='true'>
                  ‹
                </span>
              </Menu.SubTrigger>
              <Menu.Portal>
                {/* Radix positions from the inset trigger. Clear the 8px inset
                    plus an 8px gap, and align the first editor with its trigger. */}
                <Menu.SubContent
                  className='menu editor-menu'
                  sideOffset={16}
                  alignOffset={-8}
                  collisionPadding={8}
                >
                  {editors.data
                    ?.filter(id => id in names)
                    .map(id => (
                      <Menu.Item key={id} onSelect={() => void open(id)}>
                        {names[id]}
                      </Menu.Item>
                    ))}
                  {!editors.data?.some(id => id in names) && (
                    <Menu.Item disabled>
                      {editors.isPending
                        ? '…'
                        : t('사용 가능한 앱이 없어요.', 'No apps available.')}
                    </Menu.Item>
                  )}
                </Menu.SubContent>
              </Menu.Portal>
            </Menu.Sub>
            <Menu.Separator />
            <Menu.Item onSelect={onRename}>
              <Icon name='edit' size={16} />
              {t('스킬 이름 변경…', 'Rename skill…')}
            </Menu.Item>
            <Menu.Item className='danger delete-skill' onSelect={onDelete}>
              {t('스킬 삭제…', 'Delete skill…')}
            </Menu.Item>
          </Menu.Content>
        </Menu.Portal>
      </Menu.Root>
    </>
  );
}
export function DocumentBar({
  session,
  stamp,
  preview,
  browsingHistory,
  comparing,
  onPreview,
  onHistory,
  onDelete,
  onRename,
}: {
  session: DocumentSession;
  stamp: string;
  preview: boolean;
  browsingHistory: boolean;
  comparing: boolean;
  onPreview: () => void;
  onHistory: () => void;
  onDelete: () => void;
  onRename: () => void;
}) {
  const t = useText();
  return (
    <header className='toolbar' data-tauri-drag-region=''>
      <span className='file-title'>
        <Icon name='file' />
        SKILL.md
      </span>
      {comparing ? (
        <span className='filename'>{session.name}</span>
      ) : (
        <SaveStatus session={session} stamp={stamp} />
      )}
      <div className='tools'>
        {!comparing && (
          <Actions
            session={session}
            preview={preview}
            onPreview={onPreview}
            onDelete={onDelete}
            onRename={onRename}
          />
        )}
        <KeyButton
          icon='history'
          label={t('변경 기록', 'History')}
          aria-pressed={browsingHistory}
          onClick={onHistory}
        />
      </div>
    </header>
  );
}
