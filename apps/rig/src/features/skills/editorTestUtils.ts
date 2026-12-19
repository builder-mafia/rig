import { EditorView } from '@codemirror/view';
import { act, screen, waitFor } from '@testing-library/react';
import { expect } from 'vitest';

export function editorView() {
  const editor = EditorView.findFromDOM(
    screen.getByRole('textbox', { name: 'SKILL.md' }),
  );
  if (!editor) throw new Error('SKILL.md editor not mounted');
  return editor;
}

export async function findEditor(content: string) {
  await waitFor(() => expect(editorView().state.doc.toString()).toBe(content));
  return editorView();
}

export function replaceText(view: EditorView, insert: string) {
  act(() =>
    view.dispatch({
      changes: { from: 0, to: view.state.doc.length, insert },
    }),
  );
}
