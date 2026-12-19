import { invoke, isTauri } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import {
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import { useText } from '@/lib/translations';
import { Icon } from '../skills/components/Controls';
import { getUpdateErrorMessage } from './errors';

type UpdateState =
  | { kind: 'idle' | 'checking' | 'current' | 'installing' }
  | { kind: 'available'; version: string }
  | { kind: 'failed'; detail: string };
export function useUpdate(
  beforeInstall: () => Promise<boolean>,
  reveal: () => void,
) {
  const [state, setState] = useState<UpdateState>({ kind: 'idle' });
  const pending = useRef(false);
  const request = useCallback(
    async (install = false) => {
      if (pending.current) return;
      pending.current = true;
      setState({ kind: install ? 'installing' : 'checking' });
      try {
        if (install) {
          if (!(await beforeInstall())) throw new Error('Unsaved changes');
          await invoke('install_update');
        } else {
          const result = await invoke<{ version: string } | null>(
            'fetch_update',
          );
          setState(
            result
              ? { kind: 'available', version: result.version }
              : { kind: 'current' },
          );
        }
      } catch (e) {
        setState({ kind: 'failed', detail: getUpdateErrorMessage(e, '') });
      } finally {
        pending.current = false;
      }
    },
    [beforeInstall],
  );
  useEffect(() => {
    if (!isTauri()) return;
    const unlisten = listen('open-app-update', () => {
      reveal();
      void request();
    });
    return () => {
      void unlisten.then(fn => fn());
    };
  }, [request, reveal]);
  return { state, request };
}

export function Update({
  state,
  request,
  children,
}: ReturnType<typeof useUpdate> & { children: ReactNode }) {
  const t = useText();
  const busy = state.kind === 'checking' || state.kind === 'installing';
  return (
    <div className='update'>
      <button type='button' disabled={busy} onClick={() => void request()}>
        {t('업데이트 확인', 'Check for updates')}
        <Icon name='refresh' size={16} />
      </button>
      {children}
      {state.kind !== 'idle' && (
        <output
          key={state.kind}
          className='update-result'
          title={state.kind === 'failed' ? state.detail : undefined}
        >
          {state.kind === 'checking'
            ? t('확인하고 있어요…', 'Checking…')
            : state.kind === 'installing'
              ? t('설치하고 있어요…', 'Installing…')
              : state.kind === 'current'
                ? t('최신 버전이에요.', 'You’re up to date.')
                : state.kind === 'failed'
                  ? t('업데이트하지 못했어요.', 'Update failed.')
                  : state.kind === 'available' && (
                      <button type='button' onClick={() => void request(true)}>
                        {state.version}{' '}
                        {t('설치하고 재시작', 'Install and restart')}
                      </button>
                    )}
        </output>
      )}
    </div>
  );
}
