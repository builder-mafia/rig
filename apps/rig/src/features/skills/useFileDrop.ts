import { useQueryClient } from '@tanstack/react-query';
import { isTauri } from '@tauri-apps/api/core';
import { useEffect, useRef, useState } from 'react';
import { useText } from '@/lib/translations';
import {
  api,
  basename,
  codeOf,
  filesKey,
  parentPath,
  type SkillFile,
} from './api';
import { notify } from './components/Controls';

export type DropTarget = { dir: string; paths: string[] };
// Wry 0.53 reports NSDraggingInfo coordinates in AppKit points, even
// though Tauri labels them PhysicalPosition. On Retina those are already CSS pixels.
export function dropScale(platform: string, ratio: number) {
  return platform.startsWith('Mac') ? 1 : ratio;
}
export function dropDirectory(el: Element | null, currentPath: string) {
  if (
    !el ||
    document.querySelector('[role="dialog"],[role="menu"],.rig[inert]')
  )
    return;
  const folder = el.closest<HTMLElement>('[data-drop-dir]');
  if (folder) return folder.dataset.dropDir;
  if (el.closest('main') && !el.closest('.toolbar'))
    return parentPath(currentPath);
}
export function useFileDrop(
  name: string | undefined,
  file: SkillFile | undefined,
  open: (entry: SkillFile) => void,
) {
  const client = useQueryClient();
  const t = useText();
  const [drop, display] = useState<DropTarget>();
  const path = file?.path ?? 'SKILL.md';
  const current = useRef({ name, path });
  useEffect(() => {
    current.current = { name, path };
    display(undefined);
    if (!name || !isTauri()) return;
    const context = current.current;
    let active = true;
    let paths: string[] = [];
    let previous: string | undefined;
    const listen = import('@tauri-apps/api/webview').then(
      ({ getCurrentWebview }) =>
        getCurrentWebview().onDragDropEvent(({ payload }) => {
          if (!active) return;
          if (payload.type === 'leave') {
            paths = [];
            previous = undefined;
            display(undefined);
            return;
          }
          if (payload.type === 'enter' || payload.type === 'drop')
            paths = payload.paths;
          const { x, y } = payload.position;
          const scale = dropScale(navigator.platform, window.devicePixelRatio);
          const el = document.elementFromPoint(x / scale, y / scale);
          const dir = dropDirectory(el, path);
          if (payload.type !== 'drop') {
            if (previous !== dir || payload.type === 'enter') {
              previous = dir;
              display(dir === undefined ? undefined : { dir, paths });
            }
            return;
          }
          previous = undefined;
          display(undefined);
          if (dir === undefined || !paths.length) return;
          const key = filesKey(name, dir);
          void api
            .importFiles(name, dir, paths)
            .then(async names => {
              await client.cancelQueries({ queryKey: key });
              const list = await client.fetchQuery({
                queryKey: key,
                queryFn: () => api.files(name, dir),
                staleTime: 0,
              });
              if (!active || context !== current.current) return;
              const first = list.find(f => basename(f.path) === names[0]);
              if (first) open(first);
              notify(
                names.length === 1
                  ? t(names[0] + ' 파일을 추가했어요.', names[0] + ' added.')
                  : t(
                      '파일 ' + names.length + '개를 추가했어요.',
                      names.length + ' files added.',
                    ),
              );
            })
            .catch(e => {
              void client.invalidateQueries({ queryKey: key });
              notify(
                codeOf(e) === 'exists'
                  ? t(
                      '같은 이름의 파일이 있어요. 이름을 바꾼 뒤 다시 놓아 주세요.',
                      'That name is taken. Rename the file and try again.',
                    )
                  : t(
                      '파일을 추가하지 못했어요. 폴더나 바로가기는 추가할 수 없어요.',
                      'Couldn’t add files. Drop regular files, not folders or links.',
                    ),
                false,
              );
            });
        }),
    );
    return () => {
      active = false;
      void listen.then(stop => stop());
    };
  }, [client, name, path, open, t]);
  return drop;
}
