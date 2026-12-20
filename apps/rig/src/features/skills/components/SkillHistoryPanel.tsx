import * as Dialog from '@radix-ui/react-dialog';
import * as Menu from '@radix-ui/react-dropdown-menu';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { lazy, Suspense, useContext, useState } from 'react';
import { Language, useText } from '@/lib/translations';
import { api, type Version, versionKey, versionsKey } from '../api';
import type { DocumentSession } from '../skillDocumentSession';
import { useTextContent } from '../useSkillDocument';
import { Icon, Message, notify } from './Controls';

const Diff = lazy(() => import('./SkillDiff'));
export type Action = { kind: 'delete' | 'restore'; version: Version };
type Props = {
  session: DocumentSession;
  selected?: Version;
  select: (v?: Version) => void;
  confirm: (action: Action) => void;
};

function dates(locale: string) {
  const day = new Intl.DateTimeFormat(locale, {
    month: 'short',
    day: 'numeric',
  });
  const long = new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
  const time = new Intl.DateTimeFormat(locale, {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
  const year = new Date().getFullYear();
  return {
    day: (date: Date) =>
      date.getFullYear() === year ? day.format(date) : long.format(date),
    time: (date: Date) => time.format(date),
  };
}
export function SkillHistoryPanel({
  session,
  selected,
  select,
  confirm,
  onClose,
}: Props & { onClose: () => void }) {
  const t = useText();
  const format = dates(useContext(Language));
  const query = useQuery({
    queryKey: versionsKey(session.name),
    queryFn: async () => {
      if (session.pending) await session.flush();
      return api.history(session.name);
    },
  });
  const versions = query.data;
  return (
    <aside className='history'>
      <h2 data-tauri-drag-region=''>
        {t('변경 기록', 'History')}
        <button
          type='button'
          className='history-close'
          aria-label={t('변경 기록 닫기', 'Close history')}
          onClick={onClose}
        >
          <Icon name='x' />
        </button>
      </h2>
      {query.isError ? (
        <Message retry={query.refetch}>
          {t('기록을 불러오지 못했어요.', 'Could not load history.')}
        </Message>
      ) : !versions?.length ? (
        <Message>
          {query.isPending
            ? '…'
            : t('아직 변경 기록이 없어요.', 'No changes yet.')}
        </Message>
      ) : (
        <div className='versions'>
          {versions.map((version, index) => {
            const date = new Date(version.createdAt);
            const label = format.day(date);
            return (
              <div key={version.id}>
                {(!index ||
                  label !==
                    format.day(new Date(versions[index - 1].createdAt))) && (
                  <h3>{label}</h3>
                )}
                <div className='version-row'>
                  <button
                    className='cap version'
                    aria-current={version.id === selected?.id}
                    onClick={() => select(version)}
                  >
                    <span>{format.time(date)}</span>
                  </button>
                  <Menu.Root>
                    <Menu.Trigger
                      className='cap dots'
                      aria-label={t('버전 더보기', 'Version actions')}
                    >
                      <Icon name='more' size={18} />
                    </Menu.Trigger>
                    <Menu.Portal>
                      <Menu.Content className='menu' align='end' sideOffset={6}>
                        <Menu.Item
                          onSelect={() => confirm({ kind: 'restore', version })}
                        >
                          {t('이 버전으로 복원', 'Restore this version')}
                        </Menu.Item>
                        <Menu.Item
                          className='danger'
                          onSelect={() => confirm({ kind: 'delete', version })}
                        >
                          {t('이 버전 삭제', 'Delete version')}
                        </Menu.Item>
                      </Menu.Content>
                    </Menu.Portal>
                  </Menu.Root>
                </div>
              </div>
            );
          })}
        </div>
      )}
      <div className='vent' />
    </aside>
  );
}

export function ConfirmVersion({
  session,
  action,
  close,
  select,
}: Pick<Props, 'session' | 'select'> & { action: Action; close: () => void }) {
  const t = useText();
  const format = dates(useContext(Language));
  const [busy, setBusy] = useState(false);
  const client = useQueryClient();
  const { name } = session;
  const { version } = action;
  const restore = action.kind === 'restore';
  const date = new Date(version.createdAt);
  const perform = async () => {
    setBusy(true);
    try {
      if (restore) {
        await session.restore(version.id);
        notify(t('스킬을 복원했어요.', 'Skill restored.'));
        select();
      } else {
        await api.delete(name, version.id);
        client.setQueryData<Version[]>(versionsKey(name), old =>
          old?.filter(v => v.id !== version.id),
        );
        select();
        client.removeQueries({ queryKey: versionKey(name, version.id) });
        notify(t('변경 기록을 삭제했어요.', 'Version deleted.'));
      }
    } catch {
      notify(
        restore
          ? t(
              '복원하지 못했어요. 파일을 확인해 주세요.',
              'Could not restore. Check the file.',
            )
          : t('삭제하지 못했어요.', 'Could not delete the version.'),
        false,
      );
      if (session.getStatus() === 'conflict') select();
    } finally {
      close();
    }
  };
  return (
    <Dialog.Root
      open
      onOpenChange={open => {
        if (!open && !busy) close();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className='veil' />
        <Dialog.Content className={'dialog ' + action.kind} aria-busy={busy}>
          <Dialog.Title>
            {restore
              ? t('이 버전으로 복원할까요?', 'Restore this version?')
              : t('이 버전을 삭제할까요?', 'Delete this version?')}
          </Dialog.Title>
          <Dialog.Description>
            {restore
              ? t('', 'Revert to the version saved on ')
              : t('', 'Delete the version saved on ')}
            <strong>
              {format.day(date)} {format.time(date)}
            </strong>
            {restore
              ? t('에 저장한 내용으로 되돌려요.', '.')
              : t('에 저장한 내용을 삭제해요.', '.')}
            <br />
            {restore
              ? t(
                  '지금 내용도 변경 기록에서 다시 복원할 수 있어요.',
                  'You can restore the current version from History.',
                )
              : t('삭제하면 되돌릴 수 없어요.', 'This cannot be undone.')}
          </Dialog.Description>
          <div className='buttons'>
            <Dialog.Close disabled={busy}>{t('취소', 'Cancel')}</Dialog.Close>
            <button disabled={busy} onClick={perform}>
              {busy
                ? '…'
                : restore
                  ? t('복원', 'Restore')
                  : t('삭제', 'Delete')}
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function Comparison({
  session,
  selected,
  confirm,
}: Pick<Props, 'session' | 'confirm'> & { selected: Version }) {
  const t = useText();
  const [split, setSplit] = useState(true);
  const after = useTextContent(session);
  const query = useQuery({
    queryKey: versionKey(session.name, selected.id),
    queryFn: () => api.version(session.name, selected.id),
    gcTime: 60_000,
  });
  return (
    <>
      <div className='compare-bar'>
        <div className='toggle'>
          {[true, false].map(side => {
            const label = side
              ? t('나란히 보기', 'Split')
              : t('위아래로 보기', 'Stacked');
            return (
              <button
                key={label}
                title={label}
                aria-label={label}
                aria-pressed={split === side}
                onClick={() => setSplit(side)}
              >
                <span className={side ? 'halves' : 'stack'} aria-hidden>
                  <i>−</i>
                  <i>+</i>
                </span>
              </button>
            );
          })}
        </div>
        <span className='readonly'>
          <Icon name='lock' size={12} />
          {t('읽기 전용', 'Read-only')}
        </span>
        <button
          className='outline'
          disabled={query.data == null || query.data === after}
          onClick={() => confirm({ version: selected, kind: 'restore' })}
        >
          {t('이 버전으로 복원', 'Restore version')}
        </button>
      </div>
      {query.isError ? (
        <Message retry={query.refetch}>
          {t('이 버전을 열지 못했어요.', 'Could not load this version.')}
        </Message>
      ) : query.data == null ? (
        <Message>…</Message>
      ) : query.data === after ? (
        <Message>{t('지금 내용과 같아요.', 'No differences.')}</Message>
      ) : (
        <Suspense fallback={<Message>…</Message>}>
          <Diff before={query.data} after={after} split={split} />
        </Suspense>
      )}
    </>
  );
}
