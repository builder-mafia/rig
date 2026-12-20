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
import { type BrowserProps, FileTree } from './FileTree';

const STEP = 44; // 36px button and 8px gap
const BUFFER = 4;
const SkillRow = memo(function SkillRow({
  name,
  current,
  index,
  top,
  target,
  onNavigate,
  onSelect,
}: {
  name: string;
  current: boolean;
  index: number;
  top: number;
  target: boolean;
  onNavigate: (e: ReactKeyboardEvent<HTMLButtonElement>, index: number) => void;
  onSelect: (name: string) => void;
}) {
  return (
    <button
      type='button'
      className='cap skill'
      aria-current={current}
      title={name}
      style={{ top }}
      data-drop-dir={current ? '' : undefined}
      data-target={target}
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
  ...browser
}: BrowserProps & {
  items: Skill[];
  selected?: string;
  onSelect: (name: string) => void;
}) {
  const container = useRef<HTMLDivElement>(null);
  const tree = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState(0);
  const [collapsed, setCollapsed] = useState<string>();
  const selectedIndex = items.findIndex(s => s.name === selected);
  const expanded =
    selectedIndex >= 0 && (collapsed !== selected || !!browser.drop);
  const offset = expanded ? height : 0;
  const [range, setRange] = useState({ start: 0, count: 24 });
  const measure = useCallback(() => {
    const box = container.current;
    if (!box) return;
    const y = box.scrollTop;
    const above = Math.min(offset, Math.max(0, y - (selectedIndex + 1) * STEP));
    const start = Math.max(0, Math.floor((y - above) / STEP) - BUFFER);
    const count = Math.ceil((box.clientHeight || 700) / STEP) + 2 * BUFFER + 1;
    setRange(old =>
      old.start === start && old.count === count ? old : { start, count },
    );
  }, [offset, selectedIndex]);
  useLayoutEffect(() => {
    const node = tree.current;
    if (!node || !expanded || !selected) return;
    const size = () => setHeight(node.offsetHeight);
    size();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(size);
    observer.observe(node);
    return () => observer.disconnect();
  }, [expanded, selected]);
  useLayoutEffect(() => {
    const box = container.current;
    if (!box) return;
    const i = selectedIndex;
    if (i < 0) box.scrollTop = 0;
    else if (
      i * STEP < box.scrollTop ||
      (i + 1) * STEP > box.scrollTop + box.clientHeight
    )
      box.scrollTop = Math.max(0, i * STEP - box.clientHeight / 2);
  }, [selectedIndex]);
  useLayoutEffect(() => {
    const box = container.current;
    if (!box) return;
    const observer =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(measure)
        : null;
    observer?.observe(box);
    measure();
    box.addEventListener('scroll', measure, { passive: true });
    return () => {
      box.removeEventListener('scroll', measure);
      observer?.disconnect();
    };
  }, [measure]);
  const choose = useCallback(
    (name: string) => {
      if (selected === name && !browser.file)
        setCollapsed(v => (v === name ? undefined : name));
      else {
        setCollapsed(undefined);
        onSelect(name);
      }
    },
    [selected, browser.file, onSelect],
  );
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
      <div style={{ height: items.length * STEP + offset }}>
        {items.slice(start, start + range.count).map(({ name }, i) => (
          <SkillRow
            key={name}
            name={name}
            current={name === selected}
            index={start + i}
            top={(start + i) * STEP + (start + i > selectedIndex ? offset : 0)}
            target={name === selected && browser.drop?.dir === ''}
            onNavigate={onNavigate}
            onSelect={choose}
          />
        ))}
        {expanded && selected && (
          <div
            className='skill-tree'
            ref={tree}
            style={{ top: (selectedIndex + 1) * STEP }}
          >
            <FileTree key={selected} name={selected} {...browser} />
          </div>
        )}
      </div>
    </div>
  );
});

export const SkillList = memo(function SkillList({
  skills,
  selected,
  onSelect,
  onAdd,
  ...browser
}: BrowserProps & {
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
        />
      </div>
      {items.length ? (
        <Rows
          items={items}
          selected={selected}
          onSelect={onSelect}
          {...browser}
        />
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
