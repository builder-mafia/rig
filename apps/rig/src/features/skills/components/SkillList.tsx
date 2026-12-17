import { memo, useEffect, useRef, useState } from 'react';
import { useText } from '@/lib/translations';
import type { Skill } from '../api';
import { Icon } from './Controls';

const STEP = 42;
const BUFFER = 4;
const SkillRow = memo(function SkillRow({
  name,
  current,
  top,
  onSelect,
}: {
  name: string;
  current: boolean;
  top: number;
  onSelect: (name: string) => void;
}) {
  return (
    <button
      className='cap skill'
      aria-current={current}
      title={name}
      style={{ top }}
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
  useEffect(() => {
    const box = container.current!;
    const measure = () => {
      const start = Math.max(0, Math.floor(box.scrollTop / STEP) - BUFFER);
      const count =
        Math.ceil((box.clientHeight || 700) / STEP) + 2 * BUFFER + 1;
      setRange(old =>
        old.start === start && old.count === count ? old : { start, count },
      );
    };
    const observer =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(measure)
        : null;
    observer?.observe(box);
    box.addEventListener('scroll', measure);
    return () => {
      box.removeEventListener('scroll', measure);
      observer?.disconnect();
    };
  }, []);
  useEffect(() => {
    const box = container.current!;
    const i = items.findIndex(s => s.name === selected);
    if (i < 0) box.scrollTop = 0;
    else if (
      i * STEP < box.scrollTop ||
      (i + 1) * STEP > box.scrollTop + box.clientHeight
    )
      box.scrollTop = Math.max(0, i * STEP - box.clientHeight / 2);
  }, [items, selected]);
  const start = Math.min(range.start, Math.max(0, items.length - range.count));
  return (
    <div
      ref={container}
      className='skill-list'
      onKeyDown={e => {
        const index = items.findIndex(s => s.name === selected);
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
      }}
    >
      <div style={{ height: items.length * STEP }}>
        {items.slice(start, start + range.count).map(({ name }, i) => (
          <SkillRow
            key={name}
            name={name}
            current={name === selected}
            top={(start + i) * STEP}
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
}: {
  skills: Skill[];
  selected?: string;
  onSelect: (name: string) => void;
}) {
  const t = useText();
  const [query, setQuery] = useState('');
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const shortcut = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        input.current?.focus();
        input.current?.select();
      }
    };
    window.addEventListener('keydown', shortcut);
    return () => window.removeEventListener('keydown', shortcut);
  }, []);
  const search = query.trim().toLowerCase();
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
        <kbd>
          <Icon name='command' size={14} />F
        </kbd>
      </label>
      <div className='list-title'>{t('스킬', 'Skills')}</div>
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
