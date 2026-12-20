import { FaGithub } from 'react-icons/fa6';
import { FiArrowUpRight } from 'react-icons/fi';
import type { Locale } from '../i18n';
import { LocaleSwitch } from './LocaleSwitch';
import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css';
import '@fontsource/ibm-plex-mono/latin-500.css';
import './home.css';

const repository = 'https://github.com/builder-mafia/rig';
type NavigationProps = { locale: Locale; patchNotes?: boolean };

function SiteLinks({ locale, patchNotes }: NavigationProps) {
  return (
    <>
      <a href='/docs'>{locale === 'ko' ? '가이드' : 'Docs'}</a>
      <a href='/patch-notes' aria-current={patchNotes ? 'page' : undefined}>
        {locale === 'ko' ? '패치 노트' : 'Patch notes'}
      </a>
    </>
  );
}

export function SiteHeader(props: NavigationProps) {
  return (
    <header className='masthead'>
      <a href='/' className='brand' aria-label='Rig'>
        Rig
      </a>
      <nav aria-label={props.locale === 'ko' ? '주요 메뉴' : 'Main navigation'}>
        <SiteLinks {...props} />
        <a href={repository} className='source' aria-label='GitHub'>
          <FaGithub aria-hidden size={18} />
          <span>GitHub</span>
          <FiArrowUpRight size={14} aria-hidden />
        </a>
        <LocaleSwitch />
      </nav>
    </header>
  );
}

export function SiteFooter({ locale }: { locale: Locale }) {
  return (
    <footer>
      <div>
        <SiteLinks locale={locale} />
        <a href={repository}>GitHub</a>
        <a href='https://x.com/byeonggakyu'>X</a>
      </div>
      <span>© {new Date().getFullYear()} Rig</span>
    </footer>
  );
}
