import { StreamLanguage, syntaxHighlighting } from '@codemirror/language';
import { css } from '@codemirror/legacy-modes/mode/css';
import { go } from '@codemirror/legacy-modes/mode/go';
import {
  javascript,
  json,
  typescript,
} from '@codemirror/legacy-modes/mode/javascript';
import { python } from '@codemirror/legacy-modes/mode/python';
import { rust } from '@codemirror/legacy-modes/mode/rust';
import { shell } from '@codemirror/legacy-modes/mode/shell';
import { xml } from '@codemirror/legacy-modes/mode/xml';
import { yaml } from '@codemirror/legacy-modes/mode/yaml';
import { classHighlighter } from '@lezer/highlight';

const parsers = {
  ts: typescript,
  tsx: typescript,
  js: javascript,
  mjs: javascript,
  cjs: javascript,
  jsx: javascript,
  json,
  py: python,
  sh: shell,
  bash: shell,
  zsh: shell,
  css,
  yaml,
  yml: yaml,
  rs: rust,
  go,
  html: xml,
  xml,
};
export function codeLanguage(path: string) {
  const key = path.split('.').pop()?.toLowerCase();
  if (!key || !Object.hasOwn(parsers, key)) return [];
  return [
    StreamLanguage.define(parsers[key as keyof typeof parsers]),
    syntaxHighlighting(classHighlighter),
  ];
}
