import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';
import { StrictMode, Profiler } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createQueryClient } from '@/lib/queryClient';
import { Documents } from './skillDocumentSession';
import { SkillDocumentEditor } from './components/SkillDocumentEditor';
import { Rig } from '@/app/root';
import { api, libraryKey, type DocumentFile } from './api';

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
  await screen.findByDisplayValue('test-0');
  expect(document.querySelectorAll('.skill').length).toBeLessThan(32);
  fireEvent.click(screen.getByText('test-1'));
  await screen.findByDisplayValue('test-1');
  fireEvent.click(screen.getByRole('button', { name: 'test-0' }));
  await screen.findByDisplayValue('test-0');
  fireEvent.click(screen.getByRole('button', { name: 'test-0' }));
  expect(api.list).toHaveBeenCalledTimes(1);
  expect(vi.mocked(api.read).mock.calls).toEqual([['test-0'], ['test-1']]);
  for (const fn of [api.history, api.editors, api.search, api.save])
    expect(fn).not.toHaveBeenCalled();
});
it('keeps typing and a save local to the document, without re-rendering the sidebar or refetching', async () => {
  const client = mount();
  const editor = await screen.findByDisplayValue('test-0');
  commits.mockClear();
  for (let i = 1; i <= 20; i++)
    fireEvent.change(editor, { target: { value: 'v' + i } });
  fireEvent.blur(editor);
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
  await screen.findByDisplayValue('test-1');
  fireEvent.click(screen.getByRole('button', { name: 'test-0' }));
  await screen.findByDisplayValue('v20');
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
  await screen.findByDisplayValue('test-4999');
  await act(async () => done(doc('late')));
  expect(screen.queryByDisplayValue('late')).toBeNull();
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
  expect(
    document.querySelector('.gutter pre')!.textContent!.split('\n').length,
  ).toBeLessThan(100);
  const textarea = screen.getByLabelText('SKILL.md') as HTMLTextAreaElement;
  fireEvent.change(textarea, { target: { value: textarea.value + 'more' } });
  commit.mockClear();
  await act(async () => {
    await session.flush();
  });
  expect(commit).not.toHaveBeenCalled();
  expect(api.save).toHaveBeenCalledTimes(1);
});

it('coalesces focus events and reloads only a selected file whose stamp changed', async () => {
  const client = mount();
  await screen.findByDisplayValue('test-0');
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
  await screen.findByDisplayValue('external');
  expect(api.list).toHaveBeenCalledTimes(2);
  expect(api.read).toHaveBeenCalledTimes(2);
});
