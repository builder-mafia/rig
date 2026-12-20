import { QueryClientProvider } from '@tanstack/react-query';
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { Profiler, StrictMode } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { Rig } from '@/app/root';
import {
  editorView,
  findEditor,
  replaceText,
} from '@/features/skills/editorTestUtils';
import { createQueryClient } from '@/lib/queryClient';
import { api, type DocumentFile, libraryKey } from './api';
import { SkillDocumentEditor } from './components/SkillDocumentEditor';
import { Documents } from './skillDocumentSession';

const commits = vi.hoisted(() => vi.fn());
vi.mock('./components/SkillList', async importActual => {
  const { SkillList } =
    await importActual<typeof import('./components/SkillList')>();
  const { Profiler } = await import('react');
  return {
    SkillList: (props: React.ComponentProps<typeof SkillList>) => (
      <Profiler id='list' onRender={commits}>
        <SkillList {...props} />
      </Profiler>
    ),
  };
});

const skills = Array.from({ length: 5000 }, (_, i) => ({
  name: 'test-' + i,
  stamp: 'first',
}));
function doc(content: string): DocumentFile {
  return {
    content,
    path: '/test',
    stamp: 'first',
    revision: 'a',
    historyChanged: false,
    historyError: false,
  };
}
function mount() {
  const client = createQueryClient();
  render(
    <StrictMode>
      <QueryClientProvider client={client}>
        <Rig />
      </QueryClientProvider>
    </StrictMode>,
  );
  return client;
}
beforeEach(() => {
  vi.spyOn(api, 'files').mockResolvedValue([]);
  vi.spyOn(api, 'list').mockResolvedValue(skills);
  vi.spyOn(api, 'read').mockImplementation(async name => doc(name));
  vi.spyOn(api, 'save').mockResolvedValue({
    stamp: 'second',
    revision: 'b',
    historyChanged: true,
    historyError: false,
  });
  vi.spyOn(api, 'history').mockResolvedValue([]);
  vi.spyOn(api, 'search').mockResolvedValue([]);
  vi.spyOn(api, 'editors').mockResolvedValue([]);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it('loads a 5,000-item library once in strict mode, renders a viewport, and reuses A → B → A', async () => {
  mount();
  await findEditor('test-0');
  expect(document.querySelectorAll('.skill').length).toBeLessThan(32);
  fireEvent.click(screen.getByText('test-1'));
  await findEditor('test-1');
  fireEvent.click(screen.getByRole('button', { name: 'test-0' }));
  await findEditor('test-0');
  fireEvent.click(screen.getByRole('button', { name: 'test-0' }));
  expect(api.list).toHaveBeenCalledTimes(1);
  expect(vi.mocked(api.read).mock.calls).toEqual([['test-0'], ['test-1']]);
  expect(vi.mocked(api.files).mock.calls).toEqual([
    ['test-0', ''],
    ['test-1', ''],
  ]);
  for (const fn of [api.history, api.editors, api.search, api.save])
    expect(fn).not.toHaveBeenCalled();
});
it('keeps typing and a save local to the document, without re-rendering the sidebar or refetching', async () => {
  const client = mount();
  const editor = await findEditor('test-0');
  commits.mockClear();
  for (let i = 1; i <= 20; i++) replaceText(editor, 'v' + i);
  fireEvent.blur(editor.contentDOM);
  await waitFor(() => expect(screen.getByText('자동 저장됨')).toBeTruthy());
  expect(commits).not.toHaveBeenCalled();
  expect(api.save).toHaveBeenCalledTimes(1);
  expect(api.list).toHaveBeenCalledTimes(1);
  expect(api.history).not.toHaveBeenCalled();
  act(() => {
    client.setQueryData(libraryKey, [
      { name: 'test-0', stamp: 'second' },
      ...skills.slice(1),
    ]);
  });
  fireEvent.click(screen.getByText('test-1'));
  await findEditor('test-1');
  fireEvent.click(screen.getByRole('button', { name: 'test-0' }));
  await findEditor('v20');
  expect(api.read).toHaveBeenCalledTimes(2);
});
it('isolates out-of-order reads during fast navigation and makes search local', async () => {
  let done!: (doc: DocumentFile) => void;
  vi.mocked(api.read).mockReturnValueOnce(
    new Promise(resolve => {
      done = resolve;
    }),
  );
  mount();
  const search = await screen.findByLabelText('내 스킬 검색');
  await screen.findByText('test-0');
  fireEvent.change(search, { target: { value: 'test-4999' } });
  fireEvent.click(screen.getByText('test-4999'));
  await findEditor('test-4999');
  await act(async () => done(doc('late')));
  expect(editorView().state.doc.toString()).toBe('test-4999');
  expect(api.list).toHaveBeenCalledTimes(1);
  expect(api.read).toHaveBeenCalledTimes(2);
});

it('does not re-render the text editor for autosave status or mount a DOM node per line', async () => {
  const session = new Documents(createQueryClient()).get('large');
  vi.mocked(api.read).mockResolvedValueOnce(doc('text\n'.repeat(12_000)));
  await session.load('first');
  const commit = vi.fn();
  render(
    <Profiler id='editor' onRender={commit}>
      <SkillDocumentEditor session={session} />
    </Profiler>,
  );
  const view = editorView();
  const numbers = view.scrollDOM.querySelectorAll(
    '.cm-lineNumbers .cm-gutterElement',
  );
  expect(numbers.length).toBeGreaterThan(0);
  expect(numbers.length).toBeLessThan(100);
  expect(view.scrollDOM.querySelectorAll('.cm-line').length).toBeLessThan(100);
  commit.mockClear();
  for (const top of [-80, 200, 900, 10, -160, 0]) {
    view.scrollDOM.scrollTop = top;
    fireEvent.scroll(view.scrollDOM);
  }
  for (const n of [5, 8, 1]) {
    act(() =>
      view.dispatch({ selection: { anchor: view.state.doc.line(n).from } }),
    );
    expect(
      view.scrollDOM.querySelector('.cm-activeLineGutter')?.textContent,
    ).toBe(String(n));
    expect(view.scrollDOM.querySelector('.cm-activeLine')).toBe(
      view.contentDOM.children[n - 1],
    );
  }
  expect(commit).not.toHaveBeenCalled();
  expect(api.save).not.toHaveBeenCalled();
  act(() =>
    view.dispatch({ changes: { from: view.state.doc.length, insert: 'more' } }),
  );
  expect(session.getText()).toBe('text\n'.repeat(12_000) + 'more');
  await act(async () => {
    await session.flush();
  });
  expect(commit).not.toHaveBeenCalled();
  expect(api.save).toHaveBeenCalledTimes(1);
});

it('coalesces focus events and reloads only a selected file whose stamp changed', async () => {
  const client = mount();
  await findEditor('test-0');
  fireEvent.focus(window);
  expect(api.list).toHaveBeenCalledTimes(1);
  vi.mocked(api.list).mockResolvedValue([
    { name: 'test-0', stamp: 'changed' },
    ...skills.slice(1),
  ]);
  vi.mocked(api.read).mockResolvedValue({
    ...doc('external'),
    stamp: 'changed',
  });
  await client.invalidateQueries({ queryKey: libraryKey, refetchType: 'none' });
  fireEvent.focus(window);
  fireEvent.focus(window);
  await findEditor('external');
  expect(api.list).toHaveBeenCalledTimes(2);
  expect(api.read).toHaveBeenCalledTimes(2);
});

it('keeps the search shortcut without a badge and bounds overscroll in a large library', async () => {
  mount();
  const view = await findEditor('test-0');
  expect(document.querySelector('.search kbd')).toBeNull();
  fireEvent.keyDown(view.contentDOM, { key: 'f', metaKey: true });
  expect(document.activeElement).toBe(screen.getByLabelText('내 스킬 검색'));
  const list = document.querySelector('.skill-list');
  if (!list) throw new Error('Missing skill list');
  const end = Number.parseInt(
    list.querySelector('div')?.style.height ?? '',
    10,
  );
  expect(end).toBeGreaterThan(0);
  for (const top of [end, -150, end, -200]) {
    list.scrollTop = top;
    fireEvent.scroll(list);
    const visible = list.querySelectorAll('.skill');
    expect(visible.length).toBeLessThan(32);
    if (top > 0)
      expect(visible[visible.length - 1].textContent).toBe('test-4999');
    else expect(visible[0].textContent).toBe('test-0');
  }
  expect(api.list).toHaveBeenCalledTimes(1);
  expect(api.read).toHaveBeenCalledTimes(1);
});

it('keeps Korean composition out of autosave and replaces the document on reload without writing it back', async () => {
  const session = new Documents(createQueryClient()).get('typing');
  vi.mocked(api.read).mockResolvedValueOnce(doc('one\r\ntwo'));
  await session.load('first');
  render(<SkillDocumentEditor session={session} />);
  const view = editorView();
  fireEvent.compositionStart(view.contentDOM);
  act(() =>
    view.dispatch({
      changes: [
        { from: 0, to: 3, insert: '첫 줄' },
        { from: 4, insert: '두 번째 ' },
      ],
    }),
  );
  expect(session.getText()).toBe('첫 줄\n두 번째 two');
  await session.flush();
  expect(api.save).not.toHaveBeenCalled();
  fireEvent.compositionEnd(view.contentDOM);
  fireEvent.blur(view.contentDOM);
  await waitFor(() => expect(session.getStatus()).toBe('clean'));
  vi.mocked(api.read).mockResolvedValueOnce(doc('external'));
  await act(() => session.load('third'));
  expect(view.state.doc.toString()).toBe('external');
  expect(api.save).toHaveBeenCalledTimes(1);
});

it('moves keyboard focus across virtualized pages without loading intervening documents', async () => {
  mount();
  await findEditor('test-0');
  fireEvent.keyDown(screen.getByRole('button', { name: 'test-0' }), {
    key: 'End',
  });
  await findEditor('test-4999');
  const last = screen.getByRole('button', { name: 'test-4999' });
  await waitFor(() => expect(document.activeElement).toBe(last));
  fireEvent.keyDown(last, { key: 'Home' });
  await findEditor('test-0');
  await waitFor(() =>
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'test-0' }),
    ),
  );
  expect(vi.mocked(api.read).mock.calls).toEqual([['test-0'], ['test-4999']]);
});
