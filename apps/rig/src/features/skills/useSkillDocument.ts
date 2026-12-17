import { useEffect, useSyncExternalStore } from 'react';
import type { DocumentSession } from './skillDocumentSession';

export function useSkillDocument(session: DocumentSession, stamp: string) {
  useEffect(() => {
    void session.load(stamp);
  }, [session, stamp]);
  useEffect(() => () => session.leave(), [session]);
  return useSyncExternalStore(session.subscribe, session.isReady);
}
export function useTextContent(session: DocumentSession) {
  return useSyncExternalStore(session.subscribe, session.getText);
}
export function useStatus(session: DocumentSession) {
  return useSyncExternalStore(session.subscribe, session.getStatus);
}
