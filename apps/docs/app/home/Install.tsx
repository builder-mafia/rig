import { FiDownload } from 'react-icons/fi';
import type { Locale } from '../i18n';

export function Install({ locale }: { locale: Locale }) {
  const ko = locale === 'ko';
  return (
    <section
      id='install'
      className='slab install'
      aria-label={ko ? 'Rig 설치' : 'Install Rig'}
    >
      <strong>{ko ? '다운로드' : 'Download'}</strong>
      <span>
        Apple silicon, <span>{ko ? 'macOS 11 이상' : 'macOS 11 or later'}</span>
      </span>
      <a
        href='/download'
        className='brass'
        aria-label={ko ? 'Mac용 Rig 다운로드' : 'Download Rig for Mac'}
      >
        <FiDownload size={20} strokeWidth={2.2} aria-hidden />
      </a>
    </section>
  );
}
