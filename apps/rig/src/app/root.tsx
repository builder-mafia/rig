'use client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { isTauri } from '@tauri-apps/api/core';
import { DocumentLifecycle } from './DocumentLifecycle';
import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import {
  api,
  libraryKey,
  type Skill,
  type Version,
} from '@/features/skills/api';
import {
  Documents,
  type DocumentSession,
} from '@/features/skills/skillDocumentSession';
import {
  useSkillDocument,
  useStatus,
} from '@/features/skills/useSkillDocument';
import { Icon, Message } from '@/features/skills/components/Controls';
import { DocumentBar } from '@/features/skills/components/DocumentBar';
import { SkillDocumentEditor } from '@/features/skills/components/SkillDocumentEditor';
import {
  Comparison,
  ConfirmVersion,
  SkillHistoryPanel,
  type Action,
} from '@/features/skills/components/SkillHistoryPanel';
import { SkillList } from '@/features/skills/components/SkillList';
import { Update, useUpdate } from '@/features/update/Update';
import { useText } from '@/lib/translations';

const Store = lazy(() => import('@/features/skills/components/Store'));
const Markdown = lazy(
  () => import('@/features/skills/components/SkillMarkdown'),
);
type View =
  | { kind: 'store' }
  | { kind: 'edit'; preview: boolean; history: boolean }
  | { kind: 'compare'; name: string; version: Version };
const edit = { kind: 'edit', preview: false, history: false } satisfies View;
const empty: Skill[] = [];
const libraryQuery = {
  queryKey: libraryKey,
  queryFn: () => api.list(),
  staleTime: 2000,
};

function Workspace({
  skill,
  documents,
  view,
  navigate,
}: {
  skill: Skill;
  documents: Documents;
  view: Exclude<View, { kind: 'store' }>;
  navigate: (v: View) => void;
}) {
  const t = useText();
  const [session] = useState(() => documents.get(skill.name));
  const ready = useSkillDocument(session, skill.stamp);
  const [action, confirm] = useState<Action>();
  const comparing = view.kind === 'compare';
  const history = comparing || view.history;
  const preview = !comparing && view.preview;
  const select = (version?: Version) =>
    navigate(
      version
        ? { kind: 'compare', name: skill.name, version }
        : { kind: 'edit', history: true, preview: false },
    );
  if (!ready) return <OpenState session={session} stamp={skill.stamp} />;
  return (
    <>
      <main>
        <DocumentBar
          session={session}
          stamp={skill.stamp}
          preview={preview}
          browsingHistory={history}
          comparing={comparing}
          onPreview={() =>
            navigate({ kind: 'edit', preview: !preview, history })
          }
          onHistory={() =>
            navigate({ kind: 'edit', preview, history: !history })
          }
        />
        {comparing ? (
          <Comparison
            session={session}
            selected={view.version}
            confirm={confirm}
          />
        ) : preview ? (
          <Suspense
            fallback={<Message>{t('불러오는 중…', 'Loading…')}</Message>}
          >
            <Markdown session={session} />
          </Suspense>
        ) : (
          <SkillDocumentEditor session={session} />
        )}
      </main>
      {history && (
        <SkillHistoryPanel
          session={session}
          selected={comparing ? view.version : undefined}
          select={select}
          confirm={confirm}
        />
      )}
      {action && (
        <ConfirmVersion
          session={session}
          action={action}
          close={() => confirm(undefined)}
          select={v => {
            if (
              action.kind === 'restore' ||
              (comparing && view.version.id === action.version.id)
            )
              select(v);
          }}
        />
      )}
    </>
  );
}

function OpenState({
  session,
  stamp,
}: {
  session: DocumentSession;
  stamp: string;
}) {
  const t = useText();
  const status = useStatus(session);
  return (
    <main>
      <header className='toolbar' data-tauri-drag-region='' />
      {status === 'loadError' ? (
        <Message retry={() => session.load(stamp)}>
          {t('SKILL.md를 열지 못했어요.', 'Could not open SKILL.md.')}
        </Message>
      ) : (
        <Message>…</Message>
      )}
    </main>
  );
}

export function Rig() {
  const t = useText();
  const client = useQueryClient();
  const [documents] = useState(() => new Documents(client));

  const [selection, setSelection] = useState<string>();
  const [view, navigate] = useState<View>(edit);
  const [collapsed, collapse] = useState(false);
  const store = view.kind === 'store';
  const query = useQuery({ ...libraryQuery, refetchOnWindowFocus: true });
  useEffect(() => {
    // macOS can focus a still-visible webview without a visibilitychange event.
    const onFocus = () => {
      void client.fetchQuery(libraryQuery).catch(() => {});
    };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [client]);
  const skills = query.data ?? empty;
  const selected = skills.find(s => s.name === selection) ?? skills[0];
  const compare = view.kind === 'compare' && selected?.name === view.name;
  const select = useCallback((name: string) => {
    setSelection(name);
    navigate(edit);
  }, []);
  const reveal = useCallback(() => {
    collapse(false);
    navigate(edit);
  }, []);
  const update = useUpdate(documents.flushAll, reveal);
  useEffect(() => {
    const onEscape = (e: KeyboardEvent) => {
      if (
        e.defaultPrevented ||
        e.key !== 'Escape' ||
        e.isComposing ||
        document.querySelector('[role=dialog],[role=menu]')
      )
        return;
      if (compare) navigate({ kind: 'edit', history: true, preview: false });
      else navigate(edit);
    };
    window.addEventListener('keydown', onEscape);
    return () => window.removeEventListener('keydown', onEscape);
  }, [compare]);
  const toggle = t('사이드바 전환', 'Toggle sidebar');
  return (
    <div
      inert={update.state.kind === 'installing'}
      className={
        'rig' +
        (compare || collapsed ? ' wide' : '') +
        (isTauri() ? ' native' : '')
      }
    >
      <DocumentLifecycle documents={documents} />
      {!compare && (
        <aside className='sidebar' hidden={collapsed}>
          <div className='side-top' data-tauri-drag-region=''>
            <span className='traffic' />
            <button
              title={toggle}
              aria-label={toggle}
              onClick={() => collapse(true)}
            >
              <Icon name='panel-left' />
            </button>
          </div>
          <SkillList
            skills={skills}
            selected={store ? undefined : selected?.name}
            onSelect={select}
          />
          <div className='side-bottom'>
            <button
              className='cap explore'
              aria-current={store}
              onClick={() => navigate(store ? edit : { kind: 'store' })}
            >
              <Icon name={store ? 'store-active' : 'store'} />
              <span>{t('스킬 둘러보기', 'Explore skills')}</span>
            </button>
            <Update {...update} />
          </div>
        </aside>
      )}
      {(collapsed || compare) && (
        <div className='compact'>
          <span className='traffic' />
          {!compare && (
            <button
              title={toggle}
              aria-label={toggle}
              onClick={() => collapse(false)}
            >
              <Icon name='panel-left' />
            </button>
          )}
        </div>
      )}
      {store ? (
        <main>
          <Suspense fallback={<Message>…</Message>}>
            <Store
              documents={documents}
              skills={skills}
              select={select}
              close={() => navigate(edit)}
            />
          </Suspense>
        </main>
      ) : selected ? (
        <Workspace
          key={selected.name}
          skill={selected}
          documents={documents}
          view={view.kind === 'compare' && !compare ? edit : view}
          navigate={navigate}
        />
      ) : (
        <main>
          <header className='toolbar' data-tauri-drag-region='' />
          {query.isPending ? (
            <Message>…</Message>
          ) : query.isError ? (
            <Message retry={query.refetch}>
              {t('스킬을 불러오지 못했어요.', 'Could not load skills.')}
            </Message>
          ) : (
            <div className='message'>
              <h1>{t('아직 스킬이 없어요', 'No skills yet')}</h1>
              <code>~/.agents/skills/</code>
              <button onClick={() => navigate({ kind: 'store' })}>
                {t('스킬 둘러보기', 'Explore skills')}
              </button>
            </div>
          )}
        </main>
      )}
    </div>
  );
}
