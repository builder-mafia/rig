import { splitSkillMarkdown } from './markdown';

const draftKey = 'rig:new-skill';
export const template = '---\nname: \ndescription: \n---\n\n';

// Keep an unfinished skill outside the scanned library until it has a name.
export class NewSkillDraft {
  private text?: string;
  private timer?: ReturnType<typeof setTimeout>;
  private changed = false;

  get pending() {
    return this.changed;
  }

  getText() {
    if (this.text === undefined) {
      try {
        this.text = localStorage.getItem(draftKey) ?? template;
      } catch {
        this.text = template;
      }
    }
    return this.text;
  }
  edit(content: string) {
    this.text = content;
    this.changed = true;
    clearTimeout(this.timer);
    this.timer = setTimeout(this.flush, 500);
  }
  flush = () => {
    clearTimeout(this.timer);
    if (!this.changed) return;
    try {
      if (this.text === template) localStorage.removeItem(draftKey);
      else localStorage.setItem(draftKey, this.getText());
      this.changed = false;
    } catch {
      // Keep the in-memory draft accessible if local storage is unavailable.
    }
  };
  clear() {
    this.edit(template);
    this.flush();
  }
}

export function draftName(content: string) {
  const { metadata } = splitSkillMarkdown(content);
  const names = [...metadata.matchAll(/^name:[ \t]*(.*)$/gm)];
  if (names.length !== 1) return;
  const name = names[0][1].trim().replace(/^(['"])(.*)\1$/, '$2');
  return /^[\p{Ll}\p{Lo}\p{Nd}]+(?:-[\p{Ll}\p{Lo}\p{Nd}]+)*$/u.test(name) &&
    Array.from(name).length <= 64
    ? name
    : undefined;
}
