import { splitSkillMarkdown } from '../markdown';
import ReactMarkdown from 'react-markdown';
import rehypeSanitize from 'rehype-sanitize';
import remarkGfm from 'remark-gfm';
import type { DocumentSession } from '../skillDocumentSession';
import { useTextContent } from '../useSkillDocument';
import { External } from './Controls';

export default function SkillMarkdown({
  session,
}: {
  session: DocumentSession;
}) {
  const { body } = splitSkillMarkdown(useTextContent(session));
  return (
    <article className='preview'>
      <ReactMarkdown
        skipHtml
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[rehypeSanitize]}
        components={{
          img: ({ alt }) => <span>{alt}</span>,
          a: ({ href, children }) =>
            href?.startsWith('https://') ? (
              <External url={href}>{children}</External>
            ) : (
              <span>{children}</span>
            ),
        }}
      >
        {body}
      </ReactMarkdown>
    </article>
  );
}
