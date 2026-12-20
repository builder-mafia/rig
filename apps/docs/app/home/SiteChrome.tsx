import { FaGithub } from 'react-icons/fa6';
import { FiArrowUpRight } from 'react-icons/fi';
import type { Locale } from '../i18n';
import { LocaleSwitch } from './LocaleSwitch';
import '@fontsource/space-mono/latin-400.css';
import '@fontsource/space-mono/latin-700.css';
import '@fontsource/nanum-gothic-coding/400.css';
import '@fontsource/nanum-gothic-coding/700.css';
import './home.css';

const repository = 'https://github.com/builder-mafia/rig';
type NavigationProps = { locale: Locale; patchNotes?: boolean };

function PatchNotesLink({ locale, patchNotes }: NavigationProps) {
  return (
    <a href='/patch-notes' aria-current={patchNotes ? 'page' : undefined}>
      {locale === 'ko' ? '패치 노트' : 'Patch notes'}
    </a>
  );
}

export function SiteHeader(props: NavigationProps) {
  return (
    <header className='masthead'>
      <a href='/' className='brand' aria-label='Rig'>
        Rig
      </a>
      <nav aria-label={props.locale === 'ko' ? '주요 메뉴' : 'Main navigation'}>
        <PatchNotesLink {...props} />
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
        <PatchNotesLink locale={locale} />
        <a href={repository}>GitHub</a>
        <a href='https://x.com/byeonggakyu'>X</a>
      </div>
      <span>© {new Date().getFullYear()} Rig</span>
    </footer>
  );
}
