import type { Metadata } from 'next';
import { SiteFooter, SiteHeader } from '../home/SiteChrome';
import { getRequestLocale } from '../locale-server';
import { ReleaseBrowser } from './ReleaseBrowser';
import { getReleases } from './releases';
import './patch-notes.css';

const copy = {
  ko: {
    title: '패치 노트',
    description: 'Rig 버전별로 새 기능과 개선 사항, 수정한 문제를 확인하세요.',
  },
  en: {
    title: 'Patch notes',
    description:
      'Explore new features, improvements, and fixes in each version of Rig.',
  },
};

export async function generateMetadata(): Promise<Metadata> {
  return copy[await getRequestLocale()];
}

export default async function PatchNotes() {
  const locale = await getRequestLocale();
  return (
    <div className='rig-home patch-notes'>
      <SiteHeader locale={locale} patchNotes />
      <main>
        <h1>
          {copy[locale].title}
          <span aria-hidden>.</span>
        </h1>
        <ReleaseBrowser locale={locale} releases={getReleases(locale)} />
      </main>
      <SiteFooter locale={locale} />
    </div>
  );
}
