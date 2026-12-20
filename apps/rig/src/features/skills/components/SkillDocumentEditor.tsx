import { history, historyKeymap, standardKeymap } from '@codemirror/commands';
import { Compartment, EditorState, StateEffect } from '@codemirror/state';
import {
  Decoration,
  EditorView,
  highlightActiveLine,
  highlightActiveLineGutter,
  keymap,
  lineNumbers,
} from '@codemirror/view';
import { memo, useLayoutEffect, useRef } from 'react';
import { type NewSkillDraft, template } from '../newSkillDraft';
import type { DocumentSession } from '../skillDocumentSession';

const bodyHint = EditorView.decorations.compute(['doc'], state => {
  const doc = state.doc;
  if (
    doc.lines !== 6 ||
    doc.line(4).text !== '---' ||
    doc.line(5).length ||
    doc.line(6).length
  )
    return Decoration.none;
  return Decoration.set([
    Decoration.line({ class: 'empty-skill-body' }).range(doc.length),
  ]);
});

const editing = (busy: boolean) => [
  EditorState.readOnly.of(busy),
  EditorView.editable.of(!busy),
];

export const SkillDocumentEditor = memo(function SkillDocumentEditor({
  session,
}: {
  session: DocumentSession | NewSkillDraft;
}) {
  const host = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const parent = host.current;
    if (!parent) return;
    const mode = new Compartment();
    const file = 'subscribe' in session ? session : undefined;
    let busy = file?.isBusy() ?? false;
    let content = session.getText();

    // The native caret, line backgrounds and gutter share one scroll surface.
    // Only text changes cross the editor/session boundary.
    const extensions = [
      EditorView.darkTheme.of(true),
      lineNumbers(),
      file ? [] : bodyHint,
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
        'aria-label': file?.file ?? 'SKILL.md',
        spellcheck: 'false',
        autocapitalize: 'off',
        autocorrect: 'off',
        autocomplete: 'off',
      }),
      EditorView.domEventHandlers({
        compositionstart() {
          file?.compose(true);
        },
        compositionend() {
          file?.compose(false);
        },
        blur() {
          file?.compose(false);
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
    if (file?.file) {
      const path = file.file;
      void import('../codeLanguage')
        .then(({ codeLanguage }) => {
          if (parent.contains(view.dom))
            view.dispatch({
              effects: StateEffect.appendConfig.of(codeLanguage(path)),
            });
        })
        .catch(() => {}); // Plain text editing remains available if the optional chunk fails.
    }
    if (!file) {
      const start =
        content === template ? content.indexOf('name: ') + 6 : content.length;
      view.dispatch({ selection: { anchor: start }, scrollIntoView: true });
      view.focus();
      return () => {
        session.flush();
        view.destroy();
      };
    }
    const unsubscribe = file.subscribe(() => {
      const next = session.getText();
      const wasBusy = busy;
      busy = file.isBusy();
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
      file.compose(false);
    };
  }, [session]);
  return <div className='editor' ref={host} />;
});
