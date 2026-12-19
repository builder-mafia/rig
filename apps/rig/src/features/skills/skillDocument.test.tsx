import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createQueryClient } from '@/lib/queryClient';
import { api, type DocumentFile, type Receipt } from './api';
import { draftName, template } from './newSkillDraft';
import { Documents } from './skillDocumentSession';

const receipt = (revision: string): Receipt => ({
  stamp: revision,
  revision,
  historyChanged: false,
  historyError: false,
});
const file = (content: string): DocumentFile => ({
  ...receipt(content),
  content,
  path: 'SKILL.md',
});
function setup() {
  const docs = new Documents(createQueryClient());
  const session = docs.get('example');
  return { docs, session };
}
beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(api, 'read').mockResolvedValue(file('original'));
  vi.spyOn(api, 'save').mockImplementation(async (_, value) => receipt(value));
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  localStorage.removeItem('rig:new-skill');
});

it('persists an unfinished template on quit without writing a skill folder', async () => {
  const { docs } = setup();
  const text = template.replace('name: ', 'name: 회의-요약');
  docs.newSkill.edit(text);
  expect(docs.hasPending()).toBe(true);
  expect(await docs.flushAll()).toBe(true);
  const next = setup().docs.newSkill;
  expect(next.getText()).toBe(text);
  expect(draftName(next.getText())).toBe('회의-요약');
  next.clear();
  expect(setup().docs.newSkill.getText()).toBe(template);
  expect(api.save).not.toHaveBeenCalled();
});

it('never trashes a skill when the current changes cannot be saved', async () => {
  const { docs, session } = setup();
  await session.load('initial');
  vi.spyOn(api, 'trash').mockResolvedValue();
  vi.mocked(api.save).mockRejectedValue({ code: 'conflict' });
  session.edit('keep this draft');
  await expect(docs.trash(session)).rejects.toThrow();
  expect(api.trash).not.toHaveBeenCalled();
  expect(docs.get('example').getText()).toBe('keep this draft');
});

it('deduplicates pending loads, suppresses no-op edits and notices external stamps', async () => {
  const { session } = setup();
  await Promise.all([session.load('original'), session.load('original')]);
  session.edit('temporary');
  session.edit('original');
  await vi.advanceTimersByTimeAsync(2001);
  expect(api.save).not.toHaveBeenCalled();
  await session.load('original');
  expect(api.read).toHaveBeenCalledTimes(1);
  vi.mocked(api.read).mockResolvedValueOnce(file('updated'));
  await session.load('updated');
  expect(session.getText()).toBe('updated');
  expect(api.read).toHaveBeenCalledTimes(2);
});

it('waits for the end of Korean composition, debounces and groups consecutive saves', async () => {
  const { session } = setup();
  await session.load('original');
  session.compose(true);
  session.edit('ㅎ');
  await vi.advanceTimersByTimeAsync(3000);
  expect(api.save).not.toHaveBeenCalled();
  session.compose(false);
  session.edit('한');
  await vi.advanceTimersByTimeAsync(499);
  expect(api.save).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(1);
  session.edit('한글');
  await vi.advanceTimersByTimeAsync(60_000);
  session.edit('한글 편집');
  await vi.advanceTimersByTimeAsync(500);
  const calls = vi.mocked(api.save).mock.calls;
  expect(calls.map(c => c[1])).toEqual(['한', '한글', '한글 편집']);
  expect(calls[0][3]).toBe(calls[1][3]);
  expect(calls[2][3]).not.toBe(calls[1][3]);
  await session.load('original');
  await session.load('한글 편집');
  expect(api.read).toHaveBeenCalledTimes(1);
});

it('persists during sustained typing and flushes on switch', async () => {
  const { docs, session } = setup();
  await session.load('original');
  for (let i = 0; i < 5; i++) {
    session.edit(String(i));
    await vi.advanceTimersByTimeAsync(400);
  }
  expect(api.save).toHaveBeenCalledTimes(1);
  session.edit('switch');
  session.leave();
  expect(await docs.flushAll()).toBe(true);
  expect(api.save).toHaveBeenCalledTimes(2);
});

it('serializes edits across a slow write and several simultaneous flushes', async () => {
  const { session, docs } = setup();
  await session.load('original');
  let done!: (r: Receipt) => void;
  vi.mocked(api.save).mockReturnValueOnce(
    new Promise(resolve => {
      done = resolve;
    }),
  );
  session.edit('first');
  const first = session.flush();
  session.edit('second');
  const all = [docs.flushAll(), docs.flushAll()];
  expect(api.save).toHaveBeenCalledTimes(1);
  done(receipt('first-rev'));
  await first;
  await Promise.all(all);
  expect(api.save).toHaveBeenCalledTimes(2);
  expect(api.save).toHaveBeenLastCalledWith(
    'example',
    'second',
    'first-rev',
    expect.any(String),
  );
  expect(session.getText()).toBe('second');
  expect(session.getStatus()).toBe('clean');
});

it('keeps a conflicted draft when revisiting, until explicitly discarded', async () => {
  const { docs, session } = setup();
  await session.load('original');
  vi.mocked(api.save).mockRejectedValueOnce({ code: 'conflict' });
  session.edit('mine');
  expect(await docs.flushAll()).toBe(false);
  await session.load('theirs');
  expect(session.getStatus()).toBe('conflict');
  expect(session.getText()).toBe('mine');
  vi.mocked(api.read).mockResolvedValueOnce(file('theirs'));
  await session.load('theirs', true);
  expect(session.getText()).toBe('theirs');
  expect(docs.hasPending()).toBe(false);
});

it('uses the latest revision on restore and keeps the cache consistent', async () => {
  const { session } = setup();
  await session.load('original');
  session.edit('latest');
  vi.spyOn(api, 'restore').mockResolvedValue(file('old'));
  await session.restore('id');
  expect(api.restore).toHaveBeenCalledWith('example', 'id', 'latest');
  expect(session.getText()).toBe('old');
  await session.load('original');
  expect(api.read).toHaveBeenCalledTimes(1);
});

it('bounds the document cache without evicting unsaved edits', async () => {
  const { session, docs } = setup();
  await session.load('original');
  session.edit('pending');
  const second = docs.get('second');
  await second.load('original');
  for (let i = 0; i < 25; i++) await docs.get(String(i)).load('original');
  expect(docs.get('example')).toBe(session);
  expect(docs.get('second')).not.toBe(second);
  await docs.flushAll();
});
