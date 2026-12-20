import type { QueryClient } from '@tanstack/react-query';
import {
  api,
  codeOf,
  type DocumentFile,
  type Installed,
  libraryKey,
  type Receipt,
  type Skill,
  versionsKey,
} from './api';
import { NewSkillDraft } from './newSkillDraft';

type Status =
  | 'loading'
  | 'loadError'
  | 'clean'
  | 'dirty'
  | 'saving'
  | 'saveError'
  | 'conflict'
  | 'restoring'
  | 'historyError';
type Batch = { id: string; started: number; last: number };
const IDLE_SAVE = 500;
const MAX_WAIT = 2000;
// WebKit exposes getRandomValues even for custom-protocol webviews.
const batchId = () => crypto.getRandomValues(new Uint32Array(4)).join('-');

export class DocumentSession {
  private base?: DocumentFile;
  private draft = '';
  private status: Status = 'loading';
  private loading?: Promise<void>;
  private saving?: Promise<boolean>;
  private timer?: ReturnType<typeof setTimeout>;
  private dirtySince?: number;
  private batch?: Batch;
  private composing = false;
  private listedStamp?: string;
  private listeners = new Set<() => void>();

  constructor(
    readonly name: string,
    private client: QueryClient,
    private trim: () => void,
  ) {}

  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  };
  private publish(status: Status) {
    this.status = status;
    for (const fn of this.listeners) fn();
  }
  getStatus = () => this.status;
  getText = () => this.draft;
  isReady = () => !!this.base;
  isBusy = () => this.status === 'restoring' || this.status === 'loading';
  get path() {
    return this.base?.path;
  }
  get pending() {
    return (
      (!!this.base && this.draft !== this.base.content) ||
      !!this.saving ||
      this.status === 'restoring'
    );
  }
  get evictable() {
    return !this.listeners.size && !this.pending && !this.loading;
  }
  get size() {
    return this.draft.length;
  }

  // The native installer publishes exactly the reviewed bytes. Reuse them
  // without another roundtrip, but never overwrite a local draft.
  installed(file: Installed, content: string) {
    if (this.pending || this.loading) return;
    this.base = {
      ...file,
      content,
      historyChanged: false,
      historyError: false,
    };
    this.listedStamp = file.stamp;
    this.draft = content;
    this.batch = undefined;
    this.publish('clean');
  }

  // Track the stamp last observed by the sidebar separately from local writes.
  // A receipt never needs to rewrite (or invalidate) the whole list.
  load(stamp: string, discard = false): Promise<void> {
    if (this.loading) return this.loading;
    if (
      this.pending &&
      (!discard || this.saving || this.status === 'restoring')
    )
      return Promise.resolve();
    if (
      !discard &&
      this.base &&
      (this.listedStamp === stamp || this.base.stamp === stamp)
    ) {
      this.listedStamp = stamp;
      return Promise.resolve();
    }
    this.cancelTimer();
    this.publish('loading');
    this.loading = api
      .read(this.name)
      .then(doc => {
        this.listedStamp = stamp;
        this.batch = undefined;
        this.base = doc;
        this.draft = doc.content;
        this.publish('clean');
      })
      .catch(() => this.publish(this.base ? 'conflict' : 'loadError'))
      .finally(() => {
        this.loading = undefined;
        this.trim();
      });
    return this.loading;
  }
  private cancelTimer() {
    clearTimeout(this.timer);
    this.dirtySince = undefined;
  }
  compose(value: boolean) {
    if (this.composing === value) return;
    this.composing = value;
    if (value) this.cancelTimer();
    else if (this.base && this.draft !== this.base.content)
      this.edit(this.draft);
  }
  edit(text: string) {
    if (!this.base || this.status === 'restoring' || this.status === 'loading')
      return;
    this.draft = text;
    if (this.status === 'conflict') {
      this.publish('conflict');
      return;
    }
    clearTimeout(this.timer);
    if (this.draft === this.base.content && !this.saving) {
      this.dirtySince = undefined;
      this.publish('clean');
      return;
    }
    const now = Date.now();
    if (
      !this.batch ||
      now - this.batch.last >= 60_000 ||
      now - this.batch.started >= 600_000
    )
      this.batch = { id: batchId(), started: now, last: now };
    this.batch.last = now;
    this.publish('dirty');
    if (!this.composing) {
      this.dirtySince ??= now;
      this.timer = setTimeout(
        () => void this.flush(),
        Math.min(IDLE_SAVE, MAX_WAIT - (now - this.dirtySince)),
      );
    }
  }
  private invalidate(receipt: Receipt) {
    if (receipt.historyChanged)
      void this.client.invalidateQueries({ queryKey: versionsKey(this.name) });
  }
  private save(content: string, revision: string, batch: string) {
    this.publish('saving');
    return api
      .save(this.name, content, revision, batch)
      .then(receipt => {
        this.base = { ...this.base!, ...receipt, content };
        this.invalidate(receipt);
        this.publish(
          this.draft !== content
            ? 'dirty'
            : receipt.historyError
              ? 'historyError'
              : 'clean',
        );
        return true;
      })
      .catch(error => {
        this.cancelTimer();
        this.publish(codeOf(error) === 'conflict' ? 'conflict' : 'saveError');
        return false;
      })
      .finally(() => {
        this.saving = undefined;
        this.trim();
      });
  }
  flush = async (): Promise<boolean> => {
    if (
      this.status === 'loading' ||
      this.status === 'restoring' ||
      this.composing
    )
      return !this.pending;
    if (this.status === 'conflict') return !this.pending;
    this.cancelTimer();
    if (this.saving && !(await this.saving)) return false;
    if (!this.base || this.draft === this.base.content) return true;
    this.saving ??= this.save(
      this.draft,
      this.base.revision,
      this.batch?.id ?? batchId(),
    );
    return this.saving;
  };
  leave() {
    this.composing = false;
    void this.flush();
    this.batch = undefined;
  }
  async trash() {
    if (
      this.isBusy() ||
      !this.base ||
      !(await this.flush()) ||
      this.pending ||
      this.status === 'conflict'
    )
      throw new Error('Unresolved changes');
    try {
      await api.trash(this.name, this.base.revision);
    } catch (error) {
      if (codeOf(error) === 'conflict') this.publish('conflict');
      throw error;
    }
  }
  async restore(id: string) {
    if (!this.base || !(await this.flush()) || this.pending)
      throw new Error('Busy');
    this.publish('restoring');
    try {
      const result = await api.restore(this.name, id, this.base.revision);
      this.batch = undefined;
      this.base = result;
      this.draft = result.content;
      this.invalidate(result);
      this.publish('clean');
    } catch (error) {
      this.publish(codeOf(error) === 'conflict' ? 'conflict' : 'clean');
      throw error;
    }
  }
}

// Drafts survive navigation. Only clean, unsubscribed documents participate in eviction.
export class Documents {
  readonly newSkill = new NewSkillDraft();
  private sessions = new Map<string, DocumentSession>();
  constructor(private client: QueryClient) {}
  get(name: string) {
    const session =
      this.sessions.get(name) ??
      new DocumentSession(name, this.client, this.trim);
    this.sessions.delete(name);
    this.sessions.set(name, session);
    return session;
  }
  seed(file: Installed, content: string) {
    this.get(file.name).installed(file, content);
    this.trim();
  }
  async add(file: Installed, content: string) {
    this.seed(file, content);
    const skill = { name: file.name, stamp: file.stamp };
    await this.client.cancelQueries({ queryKey: libraryKey });
    this.client.setQueryData<Skill[]>(libraryKey, old =>
      [...(old ?? []).filter(s => s.name !== skill.name), skill].sort((a, b) =>
        a.name < b.name ? -1 : 1,
      ),
    );
  }
  async trash(session: DocumentSession) {
    await session.trash();
    const { name } = session;
    await this.client.cancelQueries({ queryKey: libraryKey });
    this.sessions.delete(name);
    this.client.removeQueries({ queryKey: versionsKey(name) });
    this.client.removeQueries({ queryKey: ['version', name] });
    this.client.setQueryData<Skill[]>(libraryKey, old =>
      old?.filter(s => s.name !== name),
    );
  }
  private trim = () => {
    let size = 0;
    for (const s of this.sessions.values()) size += s.size;
    for (const [key, s] of this.sessions) {
      if (this.sessions.size <= 20 && size <= 1_000_000) break;
      if (s.evictable) {
        size -= s.size;
        this.sessions.delete(key);
      }
    }
  };
  flushAll = async () => {
    this.newSkill.flush();
    const results = await Promise.all(
      Array.from(this.sessions.values(), s => s.flush()),
    );
    return results.every(Boolean) && !this.hasPending();
  };
  drafts() {
    const drafts = Array.from(this.sessions.values())
      .filter(s => s.pending)
      .map(s => ({ name: s.name, content: s.getText() }));
    if (this.newSkill.pending)
      drafts.push({ name: 'SKILL.md', content: this.newSkill.getText() });
    return drafts;
  }
  hasPending = () =>
    this.newSkill.pending ||
    Array.from(this.sessions.values()).some(s => s.pending);
}
