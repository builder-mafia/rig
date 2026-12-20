import type { Metadata } from 'next';
import { FiEdit3, FiGitPullRequest, FiPackage, FiShare2 } from 'react-icons/fi';
import { home } from './home/copy';
import { Install } from './home/Install';
import { Scene } from './home/Scene';
import { SiteFooter, SiteHeader } from './home/SiteChrome';
import { getRequestLocale } from './locale-server';

const symbols = [FiPackage, FiEdit3, FiGitPullRequest, FiShare2];

export async function generateMetadata(): Promise<Metadata> {
  const data = home[await getRequestLocale()];
  const description = [...data.description, data.takeaway].join(' ');
  return {
    title: { absolute: data.title },
    description,
    openGraph: { title: data.title, description, type: 'website' },
  };
}

export default async function Home() {
  const locale = await getRequestLocale();
  const ko = locale === 'ko';
  const data = home[locale];
  return (
    <div className='rig-home'>
      <SiteHeader locale={locale} />
      <main>
        <div className='hero'>
          <Scene locale={locale} />
          <section className='pitch'>
            <h1>
              <span>{data.headline[0]}</span>{' '}
              <span>
                {data.headline[1]}
                <span>?</span>
              </span>
            </h1>
            <p>
              {data.description.map(line => (
                <span key={line}>{line}</span>
              ))}
              <strong>{data.takeaway}</strong>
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
      <SiteFooter locale={locale} />
    </div>
  );
}
