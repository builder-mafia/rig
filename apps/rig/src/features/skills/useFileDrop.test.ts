import { expect, it } from 'vitest';
import { dropDirectory, dropScale } from './useFileDrop';

it('targets the directory of the current file, while explicit sidebar folders override it', () => {
  const doc = document.createElement('div');
  doc.innerHTML =
    '<aside><button data-drop-dir="assets"></button><button data-drop-dir=""></button></aside><main><header class="toolbar"></header><article></article></main>';
  const content = doc.querySelector('article');
  expect(dropDirectory(content, 'SKILL.md')).toBe('');
  expect(dropDirectory(content, 'assets/cover.png')).toBe('assets');
  expect(dropDirectory(content, 'scripts/lib/run.ts')).toBe('scripts/lib');
  expect(dropDirectory(doc.querySelector('button'), 'SKILL.md')).toBe('assets');
  expect(
    dropDirectory(doc.querySelector('button:last-child'), 'assets/cover.png'),
  ).toBe('');
  expect(
    dropDirectory(doc.querySelector('header'), 'SKILL.md'),
  ).toBeUndefined();
  expect(dropDirectory(null, 'SKILL.md')).toBeUndefined();
});
it('keeps AppKit point coordinates on Retina displays', () => {
  expect(dropScale('MacIntel', 2)).toBe(1);
  expect(dropScale('Win32', 2)).toBe(2);
});
