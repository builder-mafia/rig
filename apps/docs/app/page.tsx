import type { Metadata } from 'next';
import { FaGithub } from 'react-icons/fa6';
import {
  FiArrowUpRight,
  FiEdit3,
  FiGitPullRequest,
  FiPackage,
  FiShare2,
} from 'react-icons/fi';
import { home } from './home/copy';
import { Install } from './home/Install';
import { LocaleSwitch } from './home/LocaleSwitch';
import { Scene } from './home/Scene';
import { getRequestLocale } from './locale-server';
import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css';
import '@fontsource/ibm-plex-mono/latin-500.css';
import './home/home.css';

const repository = 'https://github.com/builder-mafia/rig';
const symbols = [FiPackage, FiEdit3, FiGitPullRequest, FiShare2];

export async function generateMetadata(): Promise<Metadata> {
  const data = home[await getRequestLocale()];
  const description = data.description.join(' ');
  return {
    title: { absolute: data.title },
    description,
    openGraph: { title: data.title, description, type: 'website' },
  };
}

function Wordmark() {
  return (
    <a href='/' className='brand' aria-label='Rig'>
      Rig
    </a>
  );
}

export default async function Home() {
  const locale = await getRequestLocale();
  const ko = locale === 'ko';
  const data = home[locale];
  return (
    <div className='rig-home'>
      <header className='masthead'>
        <Wordmark />
        <nav aria-label={ko ? '주요 메뉴' : 'Main navigation'}>
          <a href='/docs'>{ko ? '가이드' : 'Docs'}</a>
          <a href={repository} className='source' aria-label='GitHub'>
            <FaGithub aria-hidden size={18} />
            <span>GitHub</span>
            <FiArrowUpRight size={14} aria-hidden />
          </a>
          <LocaleSwitch />
        </nav>
      </header>
      <main>
        <div className='hero'>
          <Scene locale={locale} />
          <section className='pitch'>
            <h1>
              {data.headline}
              <span>.</span>
            </h1>
            <p>
              {data.description.map(line => (
                <span key={line}>{line}</span>
              ))}
            </p>
          </section>
          <Install locale={locale} />
        </div>
        <section
          className='slab offerings'
          aria-label={ko ? '주요 기능' : 'Features'}
        >
          <dl className='facts'>
            {data.facts.map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
          <div className='features'>
            {data.features.map(([title, body], i) => {
              const FeatureIcon = symbols[i];
              return (
                <article key={title}>
                  <FeatureIcon aria-hidden size={22} strokeWidth={1.7} />
                  <h2>{title}</h2>
                  <p>{body}</p>
                </article>
              );
            })}
          </div>
        </section>
        <section className='slab faq' aria-labelledby='faq-title'>
          <h2 id='faq-title'>{ko ? '자주 묻는 질문' : 'Questions'}</h2>
          {data.questions.map(([question, answer]) => (
            <details key={question} name='questions'>
              <summary>
                {question}
                <span aria-hidden />
              </summary>
              <p>{answer}</p>
            </details>
          ))}
        </section>
      </main>
      <footer>
        <div>
          <a href='/docs'>{ko ? '가이드' : 'Docs'}</a>
          <a href={`${repository}/releases`}>
            {ko ? '릴리스 노트' : 'Releases'}
          </a>
          <a href={repository}>GitHub</a>
          <a href='https://x.com/byeonggakyu'>X</a>
        </div>
        <span>© {new Date().getFullYear()} Rig</span>
      </footer>
    </div>
  );
}
