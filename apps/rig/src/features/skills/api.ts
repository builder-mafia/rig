import { invoke } from '@tauri-apps/api/core';

export type Skill = { name: string; stamp: string };
export type SkillFile = {
  path: string;
  kind: 'folder' | 'text' | 'image' | 'video';
  size: number;
  stamp: string;
};
export const filesKey = (name: string, dir: string) =>
  ['files', name, dir] as const;
export const basename = (path: string) => path.slice(path.lastIndexOf('/') + 1);
export const parentPath = (path: string) =>
  path.slice(0, Math.max(0, path.lastIndexOf('/')));
export type Installed = Skill & { revision: string; path: string };
export type Receipt = {
  stamp: string;
  revision: string;
  historyChanged: boolean;
  historyError: boolean;
};
export type DocumentFile = Receipt & { content: string; path: string };
export type Version = { id: string; createdAt: string; contentHash: string };
export type Listing = { source: string; slug: string; installs: number };
export type Preview = {
  token: string;
  markdown: string;
  files: string[];
  audits: {
    provider: string;
    slug: string;
    status: string;
    summary?: string;
  }[];
};
export const libraryKey = ['skills'] as const;
export const versionsKey = (name: string) => ['history', name] as const;
export const versionKey = (name: string, id: string) =>
  ['version', name, id] as const;

export const api = {
  files: (name: string, dir: string) =>
    invoke<SkillFile[]>('list_skill_files', { name, dir }),
  readFile: (name: string, path: string) =>
    invoke<DocumentFile>('read_skill_file', { name, path }),
  saveFile: (
    name: string,
    path: string,
    content: string,
    expectedRevision: string,
  ) =>
    invoke<Receipt>('save_skill_file', {
      name,
      path,
      content,
      expectedRevision,
    }),
  trashFile: (name: string, path: string, expectedStamp: string) =>
    invoke<void>('trash_skill_file', { name, path, expectedStamp }),
  media: (name: string, path: string) =>
    invoke<string>('preview_skill_media', { name, path }),
  importFiles: (name: string, dir: string, paths: string[]) =>
    invoke<string[]>('import_skill_files', { name, dir, paths }),
  rename: (name: string, newName: string, expectedRevision: string) =>
    invoke<DocumentFile>('rename_skill', { name, newName, expectedRevision }),
  list: () => invoke<Skill[]>('list_skills'),
  create: (name: string, content: string) =>
    invoke<Installed>('create_skill', { name, content }),
  trash: (name: string, expectedRevision: string) =>
    invoke<void>('trash_skill', { name, expectedRevision }),
  read: (name: string) => invoke<DocumentFile>('read_skill_document', { name }),
  save: (
    name: string,
    content: string,
    expectedRevision: string,
    batch: string,
  ) =>
    invoke<Receipt>('save_skill_document', {
      name,
      content,
      expectedRevision,
      batch,
    }),
  history: (name: string) => invoke<Version[]>('list_skill_versions', { name }),
  version: (name: string, versionId: string) =>
    invoke<string>('read_skill_version', { name, versionId }),
  restore: (name: string, versionId: string, expectedRevision: string) =>
    invoke<DocumentFile>('restore_skill_version', {
      name,
      versionId,
      expectedRevision,
    }),
  delete: (name: string, versionId: string) =>
    invoke<void>('delete_skill_version', { name, versionId }),
  editors: () => invoke<string[]>('list_skill_editors'),
  open: (name: string, editor: string) =>
    invoke<void>('open_skill_in_editor', { name, editor }),
  link: (url: string) => invoke<void>('open_external_link', { url }),
  search: (query: string) => invoke<Listing[]>('search_store', { query }),
  preview: ({ source, slug }: Listing) =>
    invoke<Preview>('preview_store_skill', { source, slug }),
  install: (slug: string, token: string) =>
    invoke<Installed>('install_store_skill', { slug, token }),
};

export function codeOf(error: unknown) {
  return error && typeof error === 'object' && 'code' in error
    ? error.code
    : undefined;
}
