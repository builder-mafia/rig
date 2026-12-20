import { useText } from '@/lib/translations';

function Bar({
  width,
  height = 12,
}: {
  width: number | string;
  height?: number;
}) {
  return <span className='skeleton-bar' style={{ width, height }} />;
}

const rows = [
  ['69%', '49%'],
  ['58%', '69%'],
  ['79%', '46%'],
  ['62%', '55%'],
  ['69%', '49%'],
  ['58%', '69%'],
  ['79%', '46%'],
  ['62%', '55%'],
];

export function SkillListSkeleton() {
  const t = useText();
  return (
    <output
      className='catalog-loading'
      aria-label={t('스킬 목록을 불러오는 중', 'Loading skills')}
    >
      {rows.map(([name, repo], row) => (
        <span className='skeleton-row' aria-hidden='true' key={row}>
          <span>
            <Bar width={name} />
            <Bar width={repo} height={10} />
          </span>
          <Bar width={40} height={10} />
        </span>
      ))}
    </output>
  );
}

export function SkillDetailsSkeleton() {
  const t = useText();
  return (
    <output
      className='detail-body detail-loading'
      aria-label={t('스킬 내용을 불러오는 중', 'Loading skill details')}
    >
      <span aria-hidden='true'>
        <span className='skeleton-heading'>
          <Bar width='55%' height={24} />
          <Bar width='18%' />
        </span>
        <Bar width='36%' />
        <span className='skeleton-description'>
          <Bar width='100%' height={14} />
          <Bar width='72%' height={14} />
        </span>
        <span className='skeleton-points'>
          <Bar width={88} height={16} />
          {['72%', '85%', '63%'].map(width => (
            <span key={width}>
              <Bar width={16} height={10} />
              <Bar width={width} />
            </span>
          ))}
        </span>
        <span className='skeleton-excerpt'>
          {['72px', '42%', '92%', '68%'].map(width => (
            <Bar key={width} width={width} height={10} />
          ))}
        </span>
      </span>
    </output>
  );
}

export function StoreError({
  scope,
  retry,
}: {
  scope: 'list' | 'details';
  retry: () => void;
}) {
  const t = useText();
  const list = scope === 'list';
  return (
    <div className='store-error'>
      <div role='alert'>
        <strong>
          {list
            ? t('스킬 목록을 불러오지 못했어요', 'Couldn’t load skills')
            : t('스킬 내용을 불러오지 못했어요', 'Couldn’t load skill details')}
        </strong>
        <p>
          {list
            ? t(
                '연결을 확인하고 다시 시도해 주세요.',
                'Check your connection and try again.',
              )
            : t(
                '다시 시도하거나 다른 스킬을 선택해 주세요.',
                'Try again or select another skill.',
              )}
        </p>
      </div>
      <button type='button' onClick={retry}>
        {t('다시 시도', 'Try again')}
      </button>
    </div>
  );
}
