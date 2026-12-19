import { history, historyKeymap, standardKeymap } from '@codemirror/commands';
import { Compartment, EditorState } from '@codemirror/state';
import {
  EditorView,
  highlightActiveLine,
  highlightActiveLineGutter,
  keymap,
  lineNumbers,
} from '@codemirror/view';
import { memo, useLayoutEffect, useRef } from 'react';
import type { DocumentSession } from '../skillDocumentSession';

const editing = (busy: boolean) => [
  EditorState.readOnly.of(busy),
  EditorView.editable.of(!busy),
];

export const SkillDocumentEditor = memo(function SkillDocumentEditor({
  session,
}: {
  session: DocumentSession;
}) {
  const host = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const parent = host.current;
    if (!parent) return;
    const mode = new Compartment();
    let busy = session.isBusy();
    let content = session.getText();

    // The native caret, line backgrounds and gutter share one scroll surface.
    // Only text changes cross the editor/session boundary.
    const extensions = [
      EditorView.darkTheme.of(true),
      lineNumbers(),
      highlightActiveLine(),
      highlightActiveLineGutter(),
      history(),
      keymap.of([
        {
          key: 'Mod-s',
          run: () => {
            void session.flush();
            return true;
          },
        },
        ...historyKeymap,
        ...standardKeymap,
      ]),
      EditorView.contentAttributes.of({
        'aria-label': 'SKILL.md',
        spellcheck: 'false',
        autocapitalize: 'off',
        autocorrect: 'off',
        autocomplete: 'off',
      }),
      EditorView.domEventHandlers({
        compositionstart() {
          session.compose(true);
        },
        compositionend() {
          session.compose(false);
        },
        blur() {
          session.compose(false);
          void session.flush();
        },
      }),
      EditorView.updateListener.of(update => {
        if (!update.docChanged) return;
        // Reuse unchanged text instead of serializing every line per keystroke.
        let next = '';
        let offset = 0;
        const previous =
          content.length === update.startState.doc.length
            ? content
            : update.startState.doc.toString(); // Normalize CRLF on first edit.
        update.changes.iterChanges((from, to, _from, _to, inserted) => {
          next += previous.slice(offset, from) + inserted.toString();
          offset = to;
        });
        content = next + previous.slice(offset);
        session.edit(content);
      }),
    ];
    const state = () =>
      EditorState.create({
        doc: content,
        extensions: [extensions, mode.of(editing(busy))],
      });
    const view = new EditorView({ parent, state: state() });
    const unsubscribe = session.subscribe(() => {
      const next = session.getText();
      const wasBusy = busy;
      busy = session.isBusy();
      if (next !== content) {
        // A reload or restore replaces the document and its undo stack.
        content = next;
        view.setState(state());
      } else if (busy !== wasBusy) {
        view.dispatch({ effects: mode.reconfigure(editing(busy)) });
      }
    });
    return () => {
      unsubscribe();
      view.destroy();
      session.compose(false);
    };
  }, [session]);
  return <div className='editor' ref={host} />;
});
