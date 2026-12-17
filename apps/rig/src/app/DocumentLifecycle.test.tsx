import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { it, vi, beforeEach, afterEach, expect } from 'vitest';
import { api, type Receipt } from '@/features/skills/api';
import { Documents } from '@/features/skills/skillDocumentSession';
import { createQueryClient } from '@/lib/queryClient';
import { DocumentLifecycle } from './DocumentLifecycle';

const invoke = vi.hoisted(() => vi.fn());
const listen = vi.hoisted(() => vi.fn());
vi.mock('@tauri-apps/api/core', () => ({ invoke, isTauri: () => true }));
vi.mock('@tauri-apps/api/event', () => ({ listen }));
const receipt = {
  revision: 'initial',
  stamp: '1',
  historyChanged: false,
  historyError: false,
};
beforeEach(() => {
  listen.mockResolvedValue(vi.fn());
  vi.spyOn(api, 'read').mockResolvedValue({
    ...receipt,
    path: 'mock',
    content: 'initial',
  });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  listen.mockReset();
  invoke.mockReset();
});
async function setup() {
  const docs = new Documents(createQueryClient());
  const file = docs.get('mine');
  await file.load('1');
  render(<DocumentLifecycle documents={docs} />);
  await waitFor(() =>
    expect(invoke).toHaveBeenCalledWith('editor_ready', { locale: 'ko' }),
  );
  file.edit('important draft');
  return { file, quit: listen.mock.calls[0][1] as () => Promise<void> };
}

it('holds native quit until the write receipt arrives', async () => {
  const { quit } = await setup();
  let finish!: (r: Receipt) => void;
  vi.spyOn(api, 'save').mockReturnValue(
    new Promise(resolve => {
      finish = resolve;
    }),
  );
  const waiting = quit();
  expect(invoke).not.toHaveBeenCalledWith('finish_quit', { quit: true });
  finish({ ...receipt, revision: 'saved' });
  await waiting;
  expect(invoke).toHaveBeenCalledWith('finish_quit', { quit: true });
  expect(api.save).toHaveBeenCalledTimes(1);
});
it('keeps a conflicted draft accessible even if the window was hidden', async () => {
  const { file, quit } = await setup();
  vi.spyOn(api, 'save').mockRejectedValue({ code: 'conflict' });
  file.leave();
  await act(quit);
  expect(invoke).toHaveBeenCalledWith('finish_quit', { quit: false });
  expect(screen.getByDisplayValue('important draft')).toBeTruthy();
  fireEvent.click(screen.getByText('취소'));
  expect(file.getText()).toBe('important draft');
  expect(invoke).not.toHaveBeenCalledWith('finish_quit', { quit: true });
});
