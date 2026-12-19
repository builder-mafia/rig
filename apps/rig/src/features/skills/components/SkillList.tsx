import {
  memo,
  type KeyboardEvent as ReactKeyboardEvent,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { useText } from '@/lib/translations';
import type { Skill } from '../api';
import { Icon } from './Controls';

const STEP = 42;
const BUFFER = 4;
const SkillRow = memo(function SkillRow({
  name,
  current,
  index,
  onNavigate,
  onSelect,
}: {
  name: string;
  current: boolean;
  index: number;
  onNavigate: (e: ReactKeyboardEvent<HTMLButtonElement>, index: number) => void;
  onSelect: (name: string) => void;
}) {
  return (
    <button
      type='button'
      className='cap skill'
      aria-current={current}
      title={name}
      style={{ top: index * STEP }}
      onKeyDown={e => onNavigate(e, index)}
      onClick={() => onSelect(name)}
    >
      <span>{name}</span>
    </button>
  );
});
const Rows = memo(function Rows({
  items,
  selected,
  onSelect,
}: {
  items: Skill[];
  selected?: string;
  onSelect: (name: string) => void;
}) {
  const container = useRef<HTMLDivElement>(null);
  const [range, setRange] = useState({ start: 0, count: 24 });
  const measure = useCallback(() => {
    const box = container.current;
    if (!box) return;
    const start = Math.max(0, Math.floor(box.scrollTop / STEP) - BUFFER);
    const count = Math.ceil((box.clientHeight || 700) / STEP) + 2 * BUFFER + 1;
    setRange(old =>
      old.start === start && old.count === count ? old : { start, count },
    );
  }, []);
  useLayoutEffect(() => {
    const box = container.current;
    if (!box) return;
    const observer =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(measure)
        : null;
    observer?.observe(box);
    box.addEventListener('scroll', measure, { passive: true });
    return () => {
      box.removeEventListener('scroll', measure);
      observer?.disconnect();
    };
  }, [measure]);
  useLayoutEffect(() => {
    const box = container.current;
    if (!box) return;
    const i = items.findIndex(s => s.name === selected);
    if (i < 0) box.scrollTop = 0;
    else if (
      i * STEP < box.scrollTop ||
      (i + 1) * STEP > box.scrollTop + box.clientHeight
    )
      box.scrollTop = Math.max(0, i * STEP - box.clientHeight / 2);
    measure();
  }, [items, selected, measure]);
  const onNavigate = useCallback(
    (e: ReactKeyboardEvent<HTMLButtonElement>, index: number) => {
      const next =
        e.key === 'ArrowDown'
          ? index + 1
          : e.key === 'ArrowUp'
            ? index - 1
            : e.key === 'Home'
              ? 0
              : e.key === 'End'
                ? items.length - 1
                : -1;
      if (!items[next]) return;
      e.preventDefault();
      onSelect(items[next].name);
      requestAnimationFrame(() =>
        container.current
          ?.querySelector<HTMLButtonElement>('[aria-current=true]')
          ?.focus(),
      );
    },
    [items, onSelect],
  );
  const start = Math.min(range.start, Math.max(0, items.length - range.count));
  return (
    <div ref={container} className='skill-list'>
      <div style={{ height: items.length * STEP }}>
        {items.slice(start, start + range.count).map(({ name }, i) => (
          <SkillRow
            key={name}
            name={name}
            current={name === selected}
            index={start + i}
            onNavigate={onNavigate}
            onSelect={onSelect}
          />
        ))}
      </div>
    </div>
  );
});

export const SkillList = memo(function SkillList({
  skills,
  selected,
  onSelect,
  onAdd,
}: {
  skills: Skill[];
  selected?: string;
  onSelect: (name: string) => void;
  onAdd: () => void;
}) {
  const t = useText();
  const [query, setQuery] = useState('');
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const shortcut = (e: KeyboardEvent) => {
      if (
        (e.metaKey || e.ctrlKey) &&
        e.key.toLowerCase() === 'f' &&
        !document.querySelector('[role=dialog],[role=menu]') &&
        !input.current?.closest('[hidden]')
      ) {
        e.preventDefault();
        input.current?.focus();
        input.current?.select();
      }
    };
    window.addEventListener('keydown', shortcut);
    return () => window.removeEventListener('keydown', shortcut);
  }, []);
  const search = query.trim().toLowerCase();
  const addLabel = t('스킬 추가', 'Add skill');
  const items = search
    ? skills.filter(s => s.name.toLowerCase().includes(search))
    : skills;
  return (
    <>
      <label className='search'>
        <Icon name='search' size={16} />
        <input
          ref={input}
          value={query}
          placeholder={t('내 스킬 검색', 'Search my skills')}
          aria-label={t('내 스킬 검색', 'Search my skills')}
          onChange={e => setQuery(e.target.value)}
          onKeyDown={e => {
            if (e.key === 'Escape') setQuery('');
            if (e.key === 'Enter' && !e.nativeEvent.isComposing && items[0])
              onSelect(items[0].name);
          }}
        />
      </label>
      <div className='list-title'>
        {t('스킬', 'Skills')}
        <button
          type='button'
          title={addLabel}
          aria-label={addLabel}
          onClick={() => {
            setQuery('');
            onAdd();
          }}
        >
          +
        </button>
      </div>
      {items.length ? (
        <Rows items={items} selected={selected} onSelect={onSelect} />
      ) : (
        <div className='no-results'>
          {search
            ? t('검색 결과가 없어요.', 'No matches.')
            : t('스킬이 없어요.', 'No skills yet.')}
        </div>
      )}
    </>
  );
});
