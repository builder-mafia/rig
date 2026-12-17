'use client';

import { Select } from 'nextra/components';
import { FiChevronDown } from 'react-icons/fi';
import { useLanguage } from '../LanguageProvider';

export function LanguageToggle() {
  const { locale, pending, setLocale } = useLanguage();
  return (
    <fieldset
      aria-label={locale === 'ko' ? '언어 선택' : 'Language'}
      disabled={pending}
      aria-busy={pending}
      className='inline-flex shrink-0'
    >
      <Select
        value={locale}
        title={locale === 'ko' ? '언어 선택' : 'Language'}
        selectedOption={
          <span className='inline-flex items-center gap-1.5'>
            <span lang={locale}>{locale === 'ko' ? '한국어' : 'English'}</span>
            <FiChevronDown aria-hidden='true' size={12} />
          </span>
        }
        options={[
          { id: 'ko', name: <span lang='ko'>한국어</span> },
          { id: 'en', name: <span lang='en'>English</span> },
        ]}
        onChange={language => {
          if (language === 'ko' || language === 'en') setLocale(language);
        }}
        anchor={{ to: 'bottom end', gap: 8 }}
        className='min-h-9 rounded-lg border border-black/10 dark:border-white/15'
      />
    </fieldset>
  );
}
