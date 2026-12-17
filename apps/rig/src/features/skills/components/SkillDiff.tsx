import { parseDiffFromFile, preloadHighlighter } from '@pierre/diffs';
import { FileDiff } from '@pierre/diffs/react';
import { use, useMemo } from 'react';

// FileDiff hydrates synchronously. Mount it only after its language and theme
// are available, including the first render under React Strict Mode.
const highlighter = preloadHighlighter({
  langs: ['text'],
  themes: ['pierre-dark'],
});

// FileDiff renders inside a shadow root. This stylesheet is static and never
// interpolates Markdown, HTML or filenames.
const diffStyles = `
  :host, pre {
    --diffs-bg: var(--screen) !important;
    --diffs-dark-bg: var(--screen) !important;
    --diffs-fg: var(--text) !important;
  }
  [data-line-type="change-deletion"] { --diffs-computed-diff-line-bg: #381e28 !important; }
  [data-line-type="change-addition"] { --diffs-computed-diff-line-bg: #11312c !important; }
  [data-line] { font-weight: 400; }
`;

export default function SkillDiff({
  before,
  after,
  split,
}: {
  before: string;
  after: string;
  split: boolean;
}) {
  use(highlighter);
  const fileDiff = useMemo(
    () =>
      parseDiffFromFile(
        { name: 'SKILL.md', contents: before, lang: 'text' },
        { name: 'SKILL.md', contents: after, lang: 'text' },
      ),
    [before, after],
  );
  return (
    <div className='diff'>
      <FileDiff
        fileDiff={fileDiff}
        disableWorkerPool
        options={{
          diffStyle: split ? 'split' : 'unified',
          diffIndicators: 'bars',
          lineDiffType: 'word',
          overflow: 'wrap',
          themeType: 'dark',
          theme: 'pierre-dark',
          unsafeCSS: diffStyles,
          disableFileHeader: true,
          disableVirtualizationBuffers: true,
          expandUnchanged: before.length + after.length < 30000,
        }}
      />
    </div>
  );
}
