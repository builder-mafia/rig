'use client';
import { FiChevronDown, FiGlobe } from 'react-icons/fi';
import { useLanguage } from '../LanguageProvider';

export function LocaleSwitch() {
  const { locale, setLocale, pending } = useLanguage();
  return (
    <label className='locale'>
      <FiGlobe size={15} aria-hidden />
      {locale === 'ko' ? '한국어' : 'English'}
      <FiChevronDown size={13} aria-hidden />
      <select
        aria-label={locale === 'ko' ? '언어 선택' : 'Language'}
        value={locale}
        disabled={pending}
        onChange={e => setLocale(e.currentTarget.value === 'ko' ? 'ko' : 'en')}
      >
        <option value='ko' lang='ko'>
          한국어
        </option>
        <option value='en' lang='en'>
          English
        </option>
      </select>
    </label>
  );
}
