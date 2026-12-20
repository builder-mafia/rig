'use client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { invoke, isTauri } from '@tauri-apps/api/core';
import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import {
  api,
  libraryKey,
  type Skill,
  type SkillFile,
  type Version,
} from '@/features/skills/api';
import { Icon, Message } from '@/features/skills/components/Controls';
import { DeleteSkill } from '@/features/skills/components/DeleteSkill';
import { DocumentBar } from '@/features/skills/components/DocumentBar';
import { DropOverlay } from '@/features/skills/components/FileTree';
import { NewSkill } from '@/features/skills/components/NewSkill';
import { ReferenceView } from '@/features/skills/components/ReferenceView';
import { RenameSkill } from '@/features/skills/components/RenameSkill';
import { SkillDocumentEditor } from '@/features/skills/components/SkillDocumentEditor';
import {
  type Action,
  Comparison,
  ConfirmVersion,
  SkillHistoryPanel,
} from '@/features/skills/components/SkillHistoryPanel';
import { SkillList } from '@/features/skills/components/SkillList';
import Store from '@/features/skills/components/Store';
import {
  type DocumentSession,
  Documents,
} from '@/features/skills/skillDocumentSession';
import { type DropTarget, useFileDrop } from '@/features/skills/useFileDrop';
import {
  useSkillDocument,
  useStatus,
} from '@/features/skills/useSkillDocument';
import { Update, useUpdate } from '@/features/update/Update';
import { useText } from '@/lib/translations';
import { DocumentLifecycle } from './DocumentLifecycle';
import { Settings } from './Settings';

const Markdown = lazy(
  () => import('@/features/skills/components/SkillMarkdown'),
);
type View =
  | { kind: 'store' }
  | { kind: 'new' }
  | { kind: 'file'; name: string; entry: SkillFile }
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
  onDeleted,
  selectSkill,
  drop,
}: {
  selectSkill: (name: string) => void;
  drop?: DropTarget;
  skill: Skill;
  documents: Documents;
  view: Exclude<View, { kind: 'store' | 'new' | 'file' }>;
  navigate: (v: View) => void;
  onDeleted: () => void;
}) {
  const t = useText();
  const [session] = useState(() => documents.get(skill.name));
  const ready = useSkillDocument(session, skill.stamp);
  const [action, confirm] = useState<Action>();
  const [renaming, setRenaming] = useState(false);
  const [deleting, setDeleting] = useState(false);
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
          onDelete={() => setDeleting(true)}
          onRename={() => setRenaming(true)}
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
        <DropOverlay name={skill.name} drop={drop} />
      </main>
      {renaming && (
        <RenameSkill
          session={session}
          documents={documents}
          close={() => setRenaming(false)}
          select={selectSkill}
        />
      )}
      {history && (
        <SkillHistoryPanel
          onClose={() => navigate({ kind: 'edit', history: false, preview })}
          session={session}
          selected={comparing ? view.version : undefined}
          select={select}
          confirm={confirm}
        />
      )}
      {deleting && (
        <DeleteSkill
          session={session}
          documents={documents}
          close={() => setDeleting(false)}
          onDeleted={onDeleted}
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
  const [creating, setCreating] = useState(false);

  const [selection, setSelection] = useState<string>();
  const [view, navigate] = useState<View>(edit);
  const add = useCallback(() => navigate({ kind: 'new' }), []);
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
  const file =
    view.kind === 'file' && view.name === selected?.name
      ? view.entry
      : undefined;
  const openFile = useCallback(
    (entry?: SkillFile) => {
      if (entry && selected)
        navigate({ kind: 'file', name: selected.name, entry });
      else navigate(edit);
    },
    [selected],
  );
  const drop = useFileDrop(
    view.kind === 'edit' || file ? selected?.name : undefined,
    file,
    openFile,
  );
  const compare = view.kind === 'compare' && selected?.name === view.name;
  const compact = collapsed || compare;
  useEffect(() => {
    if (isTauri()) void invoke('set_compact_header', { compact });
  }, [compact]);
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
    const shortcut = (e: KeyboardEvent) => {
      if (
        e.defaultPrevented ||
        e.isComposing ||
        creating ||
        update.state.kind === 'installing'
      )
        return;
      const sidebar =
        e.metaKey &&
        !e.shiftKey &&
        !e.altKey &&
        !e.ctrlKey &&
        (e.code === 'KeyB' || e.key.toLowerCase() === 'b');
      if (!sidebar && e.key !== 'Escape') return;
      if (document.querySelector('[role=dialog],[role=menu]')) return;
      if (sidebar) {
        if (compare) return;
        e.preventDefault();
        if (!e.repeat) collapse(current => !current);
        return;
      }
      if (compare) navigate({ kind: 'edit', history: true, preview: false });
      else navigate(edit);
    };
    window.addEventListener('keydown', shortcut);
    return () => window.removeEventListener('keydown', shortcut);
  }, [compare, creating, update.state.kind]);
  const toggle = t('사이드바 전환', 'Toggle sidebar');
  const sidebarButton = (
    <button
      type='button'
      title={`${toggle} (⌘B)`}
      aria-label={toggle}
      aria-keyshortcuts='Meta+B'
      aria-expanded={!collapsed}
      aria-controls='skills-sidebar'
      onClick={() => collapse(current => !current)}
    >
      <Icon name='panel-left' />
    </button>
  );
  return (
    <div
      inert={creating || update.state.kind === 'installing'}
      className={
        'rig' + (compact ? ' wide' : '') + (isTauri() ? ' native' : '')
      }
    >
      <DocumentLifecycle documents={documents} />
      {!compare && (
        <aside id='skills-sidebar' className='sidebar' hidden={collapsed}>
          <div className='side-top' data-tauri-drag-region=''>
            <span className='traffic' />
            {!collapsed && sidebarButton}
          </div>
          <SkillList
            openFile={openFile}
            file={file}
            drop={drop}
            skills={skills}
            selected={store || view.kind === 'new' ? undefined : selected?.name}
            onAdd={add}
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
            <Update {...update}>
              <Settings />
            </Update>
          </div>
        </aside>
      )}
      {compact && (
        <div className='compact'>
          <span className='traffic' />
          {!compare && sidebarButton}
        </div>
      )}
      {view.kind === 'new' ? (
        <NewSkill
          documents={documents}
          select={select}
          close={() => navigate(edit)}
          busy={creating}
          setBusy={setCreating}
        />
      ) : store ? (
        <main>
          <Store
            documents={documents}
            skills={skills}
            select={select}
            close={() => navigate(edit)}
          />
        </main>
      ) : selected && file ? (
        <ReferenceView
          key={selected.name + '/' + file.path}
          name={selected.name}
          file={file}
          documents={documents}
          onDeleted={() => navigate(edit)}
        >
          <DropOverlay name={selected.name} drop={drop} />
        </ReferenceView>
      ) : selected ? (
        <Workspace
          selectSkill={select}
          drop={drop}
          key={selected.name}
          skill={selected}
          documents={documents}
          view={
            view.kind === 'file' || (view.kind === 'compare' && !compare)
              ? edit
              : view
          }
          navigate={navigate}
          onDeleted={() => {
            const index = skills.indexOf(selected);
            setSelection((skills[index + 1] ?? skills[index - 1])?.name);
            navigate(edit);
          }}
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
              <button type='button' onClick={add}>
                {t('새 스킬 만들기', 'Create a skill')}
              </button>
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
