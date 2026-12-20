'use client';

import { useSearchParams } from 'next/navigation';
import type { MouseEvent } from 'react';
import { FiArrowUpRight, FiFileText } from 'react-icons/fi';
import type { Locale } from '../i18n';
import type { getReleases } from './releases';

type Releases = ReturnType<typeof getReleases>;
const labels = {
  ko: { new: '새 기능', improved: '개선', fixed: '수정' },
  en: { new: 'New', improved: 'Improved', fixed: 'Fixed' },
};

function selectVersion(event: MouseEvent<HTMLAnchorElement>) {
  if (
    event.button !== 0 ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey
  )
    return;
  event.preventDefault();
  const link = event.currentTarget;
  if (!link.hasAttribute('aria-current')) {
    // Next syncs useSearchParams with the History API without a server round trip.
    window.history.pushState(null, '', link.href);
  }
}

// Keep deep links and history navigation visible without scrolling the page.
function revealSelection(row: HTMLAnchorElement | null) {
  const list = row?.parentElement;
  if (!row || !list) return;
  const observer = new ResizeObserver(() => {
    const top = row.offsetTop - list.scrollTop;
    const left = row.offsetLeft - list.scrollLeft;
    if (top < 0) list.scrollTop += top;
    else if (top + row.offsetHeight > list.clientHeight)
      list.scrollTop += top + row.offsetHeight - list.clientHeight;
    if (left < 0) list.scrollLeft += left;
    else if (left + row.offsetWidth > list.clientWidth)
      list.scrollLeft += left + row.offsetWidth - list.clientWidth;
  });
  observer.observe(list);
  return () => observer.disconnect();
}

export function ReleaseBrowser({
  locale,
  releases,
}: {
  locale: Locale;
  releases: Releases;
}) {
  const ko = locale === 'ko';
  const requested = useSearchParams().get('version');
  const current =
    releases.find(item => item.version === requested) ?? releases[0];

  return (
    <div className='release-browser'>
      <nav
        className='versions'
        aria-label={ko ? '버전별 패치 노트' : 'Patch notes by version'}
      >
        {releases.map((item, index) => {
          const active = current === item;
          return (
            <a
              key={item.version}
              ref={active ? revealSelection : undefined}
              href={`?version=${item.version}`}
              aria-current={active ? 'page' : undefined}
              onClick={selectVersion}
            >
              <span>
                {item.version}
                <time dateTime={item.date}>
                  {item.date.replaceAll('-', '.')}
                </time>
              </span>
              {index === 0 && <small>{ko ? '최신' : 'Latest'}</small>}
            </a>
          );
        })}
      </nav>
      <article
        className='release'
        aria-live='polite'
        aria-labelledby='release-title'
      >
        <header>
          <div className='release-meta'>
            <span>{current.version}</span>
            <time dateTime={current.date}>{current.dateLabel}</time>
            <a
              href={`https://github.com/builder-mafia/rig/releases/tag/${current.version}`}
              target='_blank'
              rel='noopener noreferrer'
            >
              GitHub <FiArrowUpRight size={16} aria-hidden />
            </a>
          </div>
          <h2 id='release-title'>{current.title}</h2>
        </header>
        {current.diff && (
          <figure className='release-diff'>
            <figcaption>
              <FiFileText size={16} aria-hidden />
              <code>SKILL.md</code>
              {ko ? '변경 예시' : 'Example diff'}
            </figcaption>
            <del>{current.diff[0]}</del>
            <ins>{current.diff[1]}</ins>
          </figure>
        )}
        <div className='release-groups'>
          {current.groups.map(({ kind, items }) => (
            <section key={kind} data-kind={kind}>
              <h3>{labels[locale][kind]}</h3>
              <ul>
                {items.map(item => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </article>
    </div>
  );
}
