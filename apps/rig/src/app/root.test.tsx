import { QueryClientProvider } from '@tanstack/react-query';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { Toaster } from 'sonner';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { api } from '@/features/skills/api';
import {
  editorView,
  findEditor,
  replaceText,
} from '@/features/skills/editorTestUtils';
import { createQueryClient } from '@/lib/queryClient';
import { Rig } from './root';

vi.mock('@/features/skills/components/SkillDiff', () => ({
  default: ({ split }: { split: boolean }) => (
    <div>{split ? 'split-view' : 'stacked-view'}</div>
  ),
}));
const invoke = vi.hoisted(() => vi.fn());
vi.mock('@tauri-apps/api/core', () => ({ isTauri: () => false, invoke }));
const receipt = {
  historyError: false,
  historyChanged: false,
  path: '/mock',
  stamp: '1',
  revision: '1',
};
beforeEach(() => {
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  vi.spyOn(api, 'list').mockResolvedValue([{ name: 'one', stamp: '1' }]);
  vi.spyOn(api, 'read').mockImplementation(async name => ({
    ...receipt,
    content: '# ' + name,
  }));
  vi.spyOn(api, 'history').mockResolvedValue([
    { id: 'first', contentHash: 'old', createdAt: '2026-11-02T14:16:00' },
  ]);
  vi.spyOn(api, 'version').mockResolvedValue('# old');
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  invoke.mockReset();
});
async function open() {
  render(
    <QueryClientProvider client={createQueryClient()}>
      <Rig />
      <Toaster />
    </QueryClientProvider>,
  );
  await findEditor('# one');
}
const click = async (name: string) =>
  fireEvent.click(await screen.findByRole('button', { name }));

it('opens history lazily, compares read-only, switches layout locally, and restores', async () => {
  vi.spyOn(api, 'restore').mockResolvedValue({
    ...receipt,
    content: '# restored',
    historyChanged: true,
  });
  await open();
  expect(api.history).not.toHaveBeenCalled();
  await click('변경 기록');
  await screen.findByText(/2:16/);
  expect(api.version).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText(/2:16/));
  await screen.findByText('split-view');
  expect(screen.queryByRole('textbox', { name: 'SKILL.md' })).toBeNull();
  await click('위아래로 보기');
  await screen.findByText('stacked-view');
  expect(api.version).toHaveBeenCalledTimes(1);
  await click('이 버전으로 복원');
  expect(
    screen.getByRole('dialog').querySelector('strong')?.textContent,
  ).toContain('2:16');
  await click('복원');
  await findEditor('# restored');
  expect(api.restore).toHaveBeenCalledWith('one', 'first', '1');
  expect(api.list).toHaveBeenCalledTimes(1);
});
it('uses a reviewed package and a non-interactive Sonner toast without a rescan', async () => {
  vi.spyOn(api, 'search').mockResolvedValue([
    { source: 'demo/repo', slug: 'demo-skill', installs: 50 },
  ]);
  vi.spyOn(api, 'preview').mockResolvedValue({
    markdown: '# demo',
    token: 'reviewed',
    files: ['SKILL.md'],
    audits: [],
  });
  vi.spyOn(api, 'install').mockResolvedValue({
    name: 'demo-skill',
    stamp: '1',
    revision: '2',
    path: 'demo-skill/SKILL.md',
  });
  await open();
  await click('스킬 둘러보기');
  await click('내 Mac에 설치');
  await findEditor('# demo');
  expect(api.read).toHaveBeenCalledTimes(1);
  const notice = await screen.findByText('스킬을 설치했어요.');
  expect(notice.closest('button')).toBeNull();
  expect(api.install).toHaveBeenCalledWith('demo-skill', 'reviewed');
  expect(api.list).toHaveBeenCalledTimes(1);
  await click('스킬 둘러보기');
  await screen.findByText('내 스킬 열기');
  expect(api.search).toHaveBeenCalledTimes(1);
  expect(api.preview).toHaveBeenCalledTimes(1);
});
it('only checks for updates on request and rejects duplicate checks', async () => {
  let finish!: (value: null) => void;
  invoke.mockReturnValueOnce(
    new Promise(resolve => {
      finish = resolve;
    }),
  );
  await open();
  expect(invoke).not.toHaveBeenCalled();
  await click('업데이트 확인');
  await click('업데이트 확인');
  expect(invoke).toHaveBeenCalledTimes(1);
  finish(null);
  await waitFor(() =>
    expect(screen.getByText('최신 버전이에요.')).toBeTruthy(),
  );
});

it('flushes an outstanding edit before requesting the history once', async () => {
  vi.spyOn(api, 'save').mockResolvedValue({
    ...receipt,
    revision: '2',
    historyChanged: true,
  });
  await open();
  const editor = editorView();
  replaceText(editor, 'edited');
  fireEvent.blur(editor.contentDOM);
  await click('변경 기록');
  await screen.findByText(/2:16/);
  expect(api.save).toHaveBeenCalledTimes(1);
  expect(api.history).toHaveBeenCalledTimes(1);
  await click('변경 기록');
  await click('변경 기록');
  expect(api.history).toHaveBeenCalledTimes(1);
});

it('toggles between preview and editing without reopening the file', async () => {
  const content = '---\nname: example\ndescription: metadata\n---\n# one';
  vi.mocked(api.read).mockResolvedValue({ ...receipt, content });
  render(
    <QueryClientProvider client={createQueryClient()}>
      <Rig />
    </QueryClientProvider>,
  );
  await screen.findByText('one', { selector: '.skill span' });
  await click('미리보기');
  expect((await screen.findByRole('heading', { name: 'one' })).tagName).toBe(
    'H1',
  );
  expect(screen.queryByText(/metadata/)).toBeNull();
  await click('편집으로 돌아가기');
  await findEditor(content);
  expect(api.read).toHaveBeenCalledTimes(1);
});

it('debounces store searches and skips single character queries', async () => {
  vi.spyOn(api, 'search').mockResolvedValue([]);
  await open();
  await click('스킬 둘러보기');
  const search = await screen.findByPlaceholderText(
    '스킬 이름이나 설명으로 검색',
  );
  fireEvent.change(search, { target: { value: 'x' } });
  await screen.findByText('두 글자 이상 입력해 주세요.');
  for (const value of ['we', 'web', 'web design'])
    fireEvent.change(search, { target: { value } });
  await waitFor(() => expect(api.search).toHaveBeenCalledWith('web design'));
  expect(api.search).toHaveBeenCalledTimes(2);
});

it('loads only the chosen category, reuses results, and preserves all sources in search', async () => {
  vi.spyOn(api, 'search').mockImplementation(async query => [
    { slug: query + '-skill', source: 'one/repo', installs: 10 },
    { slug: query + '-skill', source: 'two/repo', installs: 90 },
  ]);
  vi.spyOn(api, 'preview').mockImplementation(async ({ slug, source }) => ({
    token: source + '/' + slug,
    markdown: '# ' + slug,
    files: ['SKILL.md'],
    audits: [],
  }));
  await open();
  await click('스킬 둘러보기');
  await screen.findByRole('heading', { name: 'design-skill' });
  expect(
    screen.getByRole('navigation', { name: '스킬 카테고리' }).children,
  ).toHaveLength(14);
  expect(api.search).toHaveBeenCalledTimes(1);
  expect(vi.mocked(api.preview).mock.calls[0][0].source).toBe('two/repo');
  await click('글쓰기');
  await screen.findByRole('heading', { name: 'writing-skill' });
  expect(screen.queryByRole('heading', { name: 'design-skill' })).toBeNull();
  await click('디자인');
  await screen.findByRole('heading', { name: 'design-skill' });
  expect(document.querySelectorAll('.result')).toHaveLength(1);
  const search = screen.getByRole('searchbox');
  fireEvent.change(search, { target: { value: 'design' } });
  await waitFor(() =>
    expect(document.querySelectorAll('.result')).toHaveLength(2),
  );
  await screen.findByRole('heading', { name: 'design-skill' });
  fireEvent.keyDown(search, { key: 'Escape' });
  expect(document.querySelectorAll('.result')).toHaveLength(1);
  expect(vi.mocked(api.search).mock.calls).toEqual([['design'], ['writing']]);
  expect(api.preview).toHaveBeenCalledTimes(3);
});

const firstSkill = { slug: 'first-skill', source: 'first/repo', installs: 12 };
const secondSkill = { slug: 'second-skill', source: 'next/repo', installs: 8 };
const packagePreview = {
  token: 'checked',
  markdown: '# Guide',
  files: ['SKILL.md'],
  audits: [],
};

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<T>((accept, fail) => {
    resolve = accept;
    reject = fail;
  });
  return { promise, resolve, reject };
}

it('shows both skeletons for a pending list and retries a failed category without changing it', async () => {
  const pending = deferred<(typeof firstSkill)[]>();
  const retry = deferred<(typeof firstSkill)[]>();
  vi.spyOn(api, 'search')
    .mockResolvedValueOnce([])
    .mockReturnValueOnce(pending.promise)
    .mockReturnValueOnce(retry.promise);
  vi.spyOn(api, 'preview').mockResolvedValue(packagePreview);
  await open();
  await click('스킬 둘러보기');
  await screen.findByText('검색 결과가 없어요.');
  expect(document.querySelector('.skeleton-row')).toBeNull();
  await click('글쓰기');
  expect(
    screen.getByRole('status', { name: '스킬 목록을 불러오는 중' }).children,
  ).toHaveLength(8);
  expect(
    screen.getByRole('status', { name: '스킬 내용을 불러오는 중' }),
  ).toBeTruthy();
  expect(api.preview).not.toHaveBeenCalled();
  pending.reject(new Error('offline'));
  await screen.findByText('스킬 목록을 불러오지 못했어요');
  expect(document.querySelector('.detail-loading')).toBeNull();
  await click('다시 시도');
  await screen.findByRole('status', { name: '스킬 목록을 불러오는 중' });
  expect(screen.queryByRole('alert')).toBeNull();
  retry.resolve([firstSkill]);
  await screen.findByRole('heading', { name: firstSkill.slug });
  expect(vi.mocked(api.search).mock.calls).toEqual([
    ['design'],
    ['writing'],
    ['writing'],
  ]);
  expect(api.preview).toHaveBeenCalledTimes(1);
});

it('retains the selected result on a preview error and retries just that preview', async () => {
  vi.spyOn(api, 'search').mockResolvedValue([firstSkill, secondSkill]);
  const retry = deferred<typeof packagePreview>();
  vi.spyOn(api, 'preview')
    .mockResolvedValueOnce(packagePreview)
    .mockRejectedValueOnce(new Error('unavailable'))
    .mockReturnValueOnce(retry.promise);
  await open();
  await click('스킬 둘러보기');
  await screen.findByRole('heading', { name: firstSkill.slug });
  const second = screen.getByRole('button', { name: /second-skill/ });
  fireEvent.click(second);
  await screen.findByText('스킬 내용을 불러오지 못했어요');
  expect(second.getAttribute('aria-current')).toBe('true');
  expect(screen.queryByText('내 Mac에 설치')).toBeNull();
  await click('다시 시도');
  await screen.findByRole('status', { name: '스킬 내용을 불러오는 중' });
  expect(document.querySelector('.catalog-loading')).toBeNull();
  expect(screen.queryByRole('alert')).toBeNull();
  retry.resolve(packagePreview);
  await screen.findByRole('heading', { name: secondSkill.slug });
  expect(api.search).toHaveBeenCalledTimes(1);
  expect(vi.mocked(api.preview).mock.calls).toEqual([
    [firstSkill],
    [secondSkill],
    [secondSkill],
  ]);
});

it('ignores a late preview failure when a different skill is already open', async () => {
  const late = deferred<typeof packagePreview>();
  vi.spyOn(api, 'search').mockResolvedValue([firstSkill, secondSkill]);
  vi.spyOn(api, 'preview')
    .mockReturnValueOnce(late.promise)
    .mockResolvedValue(packagePreview);
  await open();
  await click('스킬 둘러보기');
  const next = await screen.findByRole('button', { name: /second-skill/ });
  expect(
    screen.getByRole('status', { name: '스킬 내용을 불러오는 중' }),
  ).toBeTruthy();
  fireEvent.click(next);
  await screen.findByRole('heading', { name: secondSkill.slug });
  late.reject(new Error('stale'));
  await late.promise.catch(() => {});
  expect(screen.queryByRole('alert')).toBeNull();
  expect(screen.getByRole('heading', { name: secondSkill.slug })).toBeTruthy();
});
