import { useMemo, useState, useSyncExternalStore } from 'react';
import type { DocumentSession } from '../skillDocumentSession';
import { useTextContent } from '../useSkillDocument';

const LINE = 27;
const TOP = 18;
function onResize(notify: () => void) {
  window.addEventListener('resize', notify);
  return () => window.removeEventListener('resize', notify);
}
const visibleLines = () => Math.ceil(window.innerHeight / LINE) + 2;

// Search for line breaks directly. Avoid allocating a string per line when
// editing or dragging the selection through a large Markdown file.
function breaks(text: string, end = text.length) {
  let count = 0;
  for (
    let index = text.indexOf('\n');
    index >= 0 && index < end;
    index = text.indexOf('\n', index + 1)
  )
    count++;
  return count;
}

export function SkillDocumentEditor({ session }: { session: DocumentSession }) {
  const text = useTextContent(session);
  const busy = useSyncExternalStore(session.subscribe, session.isBusy);
  const [line, setLine] = useState(0);
  const [scroll, setScroll] = useState(0);
  const lineCount = useMemo(() => 1 + breaks(text), [text]);
  // The gutter is a single text node, windowed independently of the document size.
  const viewport = useSyncExternalStore(onResize, visibleLines);
  const start = Math.floor(scroll / LINE);
  const count = Math.max(0, Math.min(lineCount - start, viewport));
  const numbers = Array.from({ length: count }, (_, i) => start + i + 1).join(
    '\n',
  );
  function caret(el: HTMLTextAreaElement) {
    const offset =
      el.selectionDirection === 'backward'
        ? el.selectionStart
        : el.selectionEnd;
    setLine(breaks(el.value, offset));
  }
  return (
    <div
      className='editor'
      style={
        {
          '--gutter': Math.max(56, String(lineCount).length * 8 + 24) + 'px',
        } as React.CSSProperties
      }
    >
      <div
        className='line-mark'
        style={{ top: TOP + line * LINE - scroll }}
        aria-hidden
      />
      <div className='gutter' aria-hidden>
        <pre style={{ top: TOP + start * LINE - scroll }}>{numbers}</pre>
        <span style={{ top: TOP + line * LINE - scroll }}>{line + 1}</span>
      </div>
      <textarea
        aria-label='SKILL.md'
        value={text}
        wrap='off'
        spellCheck={false}
        autoCapitalize='off'
        autoCorrect='off'
        autoComplete='off'
        readOnly={busy}
        onKeyDown={e => {
          if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
            e.preventDefault();
            void session.flush();
          }
        }}
        onSelect={e => caret(e.currentTarget)}
        onCompositionStart={() => session.compose(true)}
        onCompositionEnd={() => session.compose(false)}
        onChange={e => {
          session.edit(e.currentTarget.value);
          caret(e.currentTarget);
        }}
        onBlur={() => {
          session.compose(false);
          void session.flush();
        }}
        onScroll={e => setScroll(e.currentTarget.scrollTop)}
      />
    </div>
  );
}
