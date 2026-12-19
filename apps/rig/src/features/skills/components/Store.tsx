import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useText } from '@/lib/translations';
import {
  api,
  codeOf,
  type Listing,
  libraryKey,
  type Preview,
  type Skill,
} from '../api';
import { splitSkillMarkdown } from '../markdown';
import type { Documents } from '../skillDocumentSession';
import { External, Icon, KeyButton, Message, notify } from './Controls';
import {
  SkillDetailsSkeleton,
  SkillListSkeleton,
  StoreError,
} from './StoreFeedback';

const count = new Intl.NumberFormat('en', {
  notation: 'compact',
  maximumFractionDigits: 1,
});
const cacheTime = 300_000;
const categories = [
  { query: 'design', ko: '디자인', en: 'Design' },
  { query: 'writing', ko: '글쓰기', en: 'Writing' },
  { query: 'document', ko: '문서', en: 'Documents' },
  { query: 'video', ko: '영상', en: 'Video' },
  { query: 'marketing', ko: '마케팅', en: 'Marketing' },
  { query: 'productivity', ko: '생산성', en: 'Productivity' },
  { query: 'automation', ko: '자동화', en: 'Automation' },
  { query: 'agents', ko: 'AI 에이전트', en: 'AI agents' },
  { query: 'frontend', ko: '프론트엔드', en: 'Frontend' },
  { query: 'backend', ko: '백엔드', en: 'Backend' },
  { query: 'mobile', ko: '모바일', en: 'Mobile' },
  { query: 'data', ko: '데이터', en: 'Data' },
  { query: 'testing', ko: '테스트', en: 'Testing' },
  { query: 'devops', ko: 'DevOps', en: 'DevOps' },
];

// Keep every source in the query cache for direct searches. In category
// browsing, show one popular source per skill instead of a run of forks.
function distinctSkills(listings: Listing[]) {
  const bySlug = new Map<string, Listing>();
  for (const skill of listings) {
    const previous = bySlug.get(skill.slug);
    if (!previous || previous.installs < skill.installs)
      bySlug.set(skill.slug, skill);
  }
  return Array.from(bySlug.values());
}

function summary(markdown: string) {
  const { metadata, body } = splitSkillMarkdown(markdown);
  const description = metadata
    .match(/^description:\s*(.+)$/m)?.[1]
    ?.replace(/^['"]|['"]$/g, '');
  const points = body
    .split(/\r?\n/)
    .filter(s => /^#{2,3} +/.test(s))
    .slice(0, 3)
    .map(s => s.replace(/^#+ +/, ''));
  return {
    description:
      description?.length && !/^[>|][-+]?$/.test(description)
        ? description
        : null,
    points,
    body: body.trim(),
  };
}

function Details({ preview, listing }: { preview: Preview; listing: Listing }) {
  const t = useText();
  const [full, setFull] = useState(false);
  const url = 'https://skills.sh/' + listing.source + '/' + listing.slug;
  const { description, points, body } = summary(preview.markdown);
  return (
    <div className='detail-body'>
      <div className='title-row'>
        <h2>{listing.slug}</h2>
        <External url={url}>
          {t('skills.sh에서 보기', 'View on skills.sh')}
        </External>
      </div>
      <External url={'https://github.com/' + listing.source}>
        {listing.source}
      </External>
      {description && <p>{description}</p>}
      {points.length > 0 && (
        <section>
          <h3>{t('주요 지침', 'Highlights')}</h3>
          <ol>
            {points.map((point, i) => (
              <li key={i}>{point}</li>
            ))}
          </ol>
        </section>
      )}
      <div className='excerpt'>
        <div className='title-row'>
          SKILL.md
          <button type='button' onClick={() => setFull(!full)}>
            {full
              ? t('접기', 'Collapse')
              : t('원본 전체 보기', 'View full source')}
          </button>
        </div>
        <pre>
          {full
            ? preview.markdown
            : body.slice(0, 260) + (body.length > 260 ? '…' : '')}
        </pre>
      </div>
      {preview.files.length > 1 && (
        <details>
          <summary>
            {t('함께 설치할 파일', 'Included files')} (
            {preview.files.length - 1})
          </summary>
          {preview.files
            .filter(p => p !== 'SKILL.md')
            .map(p => (
              <div key={p}>{p}</div>
            ))}
        </details>
      )}
      <div className='audits'>
        {preview.audits.length === 0 ? (
          t('보안 점검 결과가 없어요.', 'No audit results available.')
        ) : preview.audits.every(a => a.status === 'pass') ? (
          t(
            '✓ 보안 점검 ' + preview.audits.length + '건 통과',
            '✓ Passed ' + preview.audits.length + ' checks',
          )
        ) : (
          <span className='warning'>
            {t(
              '설치 전에 점검 결과를 확인해 주세요.',
              'Review warnings before installing.',
            )}
          </span>
        )}
        {preview.audits.map(a => (
          <span title={a.summary} key={a.slug}>
            <External url={url + '/security/' + a.slug}>
              {a.provider}
              {a.status !== 'pass' ? ' (' + a.status + ')' : ''}
            </External>
          </span>
        ))}
      </div>
    </div>
  );
}
export default function Store({
  documents,
  skills,
  select,
  close,
}: {
  documents: Documents;
  skills: Skill[];
  select: (name: string) => void;
  close: () => void;
}) {
  const client = useQueryClient();
  const t = useText();
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState(categories[0]);
  const [active, setActive] = useState<Listing>();
  const term = search.trim().toLowerCase();
  useEffect(() => {
    if (term === query) return;
    const timer = setTimeout(() => {
      setQuery(term);
      setActive(undefined);
    }, 300);
    return () => clearTimeout(timer);
  }, [term, query]);
  const q = query || category.query;
  const results = useQuery({
    queryKey: ['store', q],
    queryFn: () => api.search(q),
    enabled: q.length >= 2,
    networkMode: 'always',
    staleTime: cacheTime,
    select: query ? undefined : distinctSkills,
  });
  const listFailed = results.isError && !results.isFetching;
  const current = listFailed
    ? undefined
    : (results.data?.find(
        s => s.slug === active?.slug && s.source === active.source,
      ) ?? results.data?.[0]);
  const preview = useQuery({
    queryKey: ['preview', current?.source, current?.slug],
    queryFn: () => api.preview(current!),
    enabled: !!current && term === query,
    networkMode: 'always',
    staleTime: cacheTime,
    gcTime: 60_000,
  });
  const install = useMutation({
    mutationFn: ({
      slug,
      token,
    }: {
      slug: string;
      token: string;
      markdown: string;
    }) => api.install(slug, token),
    onSuccess: async (file, { markdown }) => {
      documents.seed(file, markdown);
      const skill = { name: file.name, stamp: file.stamp };
      await client.cancelQueries({ queryKey: libraryKey });
      client.setQueryData<Skill[]>(libraryKey, old =>
        [...(old ?? []).filter(s => s.name !== skill.name), skill].sort(
          (a, b) => (a.name < b.name ? -1 : 1),
        ),
      );
      notify(t('스킬을 설치했어요.', 'Skill installed.'));
    },
    onError: error => {
      const code = codeOf(error);
      if (code === 'expired') {
        void preview.refetch();
        notify(
          t(
            '스킬을 다시 불러왔어요. 내용을 확인해 주세요.',
            'Review the refreshed skill before installing.',
          ),
          false,
        );
      } else if (code === 'exists') {
        void client.invalidateQueries({ queryKey: libraryKey });
        notify(
          t('같은 이름의 폴더가 있어요.', 'This folder already exists.'),
          false,
        );
      } else notify(t('설치하지 못했어요.', 'Could not install skill.'), false);
    },
  });
  const installed = skills.some(s => s.name === current?.slug);
  const loading = term !== query || (results.isFetching && !results.data);
  const loadingDetails =
    loading || (!!current && preview.isFetching && !preview.data);
  return (
    <>
      <header data-tauri-drag-region='' className='toolbar'>
        <h1>{t('스킬 둘러보기', 'Explore skills')}</h1>
        <External url='https://skills.sh'>skills.sh</External>
        <div className='tools'>
          <KeyButton icon='close' label={t('닫기', 'Close')} onClick={close} />
        </div>
      </header>
      <nav
        className='categories'
        aria-label={t('스킬 카테고리', 'Skill categories')}
      >
        {categories.map(item => (
          <button
            type='button'
            key={item.query}
            disabled={install.isPending}
            aria-pressed={!term && item === category}
            onClick={() => {
              if (item === category && !term && !query) return;
              setCategory(item);
              setSearch('');
              setQuery('');
              setActive(undefined);
            }}
          >
            {t(item.ko, item.en)}
          </button>
        ))}
      </nav>
      <div className='store-layout'>
        <section className='catalog'>
          <label className='search'>
            <Icon name='search' size={16} />
            <input
              type='search'
              maxLength={120}
              disabled={install.isPending}
              value={search}
              onChange={e => setSearch(e.target.value)}
              onKeyDown={e => {
                if (
                  e.key === 'Escape' &&
                  search &&
                  !e.nativeEvent.isComposing
                ) {
                  e.preventDefault();
                  setSearch('');
                  setQuery('');
                  setActive(undefined);
                }
              }}
              placeholder={t('스킬 이름이나 설명으로 검색', 'Search skills')}
            />
          </label>
          <div className='title-row'>
            <span>
              {term ? t('검색 결과', 'Results') : t(category.ko, category.en)}
              {!loading && results.data && (
                <span className='result-count'>{results.data.length}</span>
              )}
            </span>
            {t('누적 설치', 'Installs')}
          </div>
          {loading ? (
            <SkillListSkeleton />
          ) : q.length < 2 ? (
            <Message>
              {t(
                '두 글자 이상 입력해 주세요.',
                'Enter at least two characters.',
              )}
            </Message>
          ) : listFailed ? (
            <StoreError scope='list' retry={() => void results.refetch()} />
          ) : !results.data?.length ? (
            <Message>{t('검색 결과가 없어요.', 'No results.')}</Message>
          ) : (
            <div className='results' key={query ? 'search:' + q : q}>
              {results.data.map(s => (
                <button
                  type='button'
                  key={s.source + '/' + s.slug}
                  title={s.slug + ' · ' + s.source}
                  className='cap result'
                  disabled={install.isPending}
                  aria-current={
                    current?.slug === s.slug && current.source === s.source
                  }
                  onClick={() => setActive(s)}
                >
                  <span>
                    <strong>{s.slug}</strong>
                    <small>{s.source}</small>
                  </span>
                  <span>{count.format(s.installs)}</span>
                </button>
              ))}
            </div>
          )}
        </section>
        <section className='details'>
          {loadingDetails ? (
            <SkillDetailsSkeleton />
          ) : !current ? null : preview.isError || !preview.data ? (
            <StoreError scope='details' retry={() => void preview.refetch()} />
          ) : (
            <>
              <Details
                key={preview.data.token}
                preview={preview.data}
                listing={current}
              />
              <footer>
                <div>
                  {t('설치 위치', 'Install location')}
                  <code>~/.agents/skills/{current.slug}/</code>
                </div>
                <button
                  type='button'
                  className='install'
                  disabled={install.isPending || preview.isFetching}
                  onClick={() => {
                    if (installed) select(current.slug);
                    else
                      install.mutate(
                        {
                          slug: current.slug,
                          token: preview.data!.token,
                          markdown: preview.data!.markdown,
                        },
                        { onSuccess: s => select(s.name) },
                      );
                  }}
                >
                  {installed
                    ? t('내 스킬 열기', 'Open skill')
                    : install.isPending
                      ? t('설치 중…', 'Installing…')
                      : t('내 Mac에 설치', 'Install on Mac')}
                </button>
              </footer>
            </>
          )}
        </section>
      </div>
    </>
  );
}
