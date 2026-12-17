'use client';

import { QueryClientProvider } from '@tanstack/react-query';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { Toaster } from 'sonner';
import { createQueryClient } from '@/lib/queryClient';
import { getLocale, Language, type Locale } from '@/lib/translations';
import { Rig } from './root';

const subscribe = () => () => {};
export default function Home() {
  const [client] = useState(createQueryClient);
  const language = useSyncExternalStore<Locale | undefined>(
    subscribe,
    getLocale,
    () => undefined,
  );
  useEffect(() => {
    if (language) document.documentElement.lang = language;
  }, [language]);
  return (
    language && (
      <Language.Provider value={language}>
        <QueryClientProvider client={client}>
          <Rig />
          <Toaster
            theme='dark'
            offset={34}
            visibleToasts={2}
            position='bottom-right'
          />
        </QueryClientProvider>
      </Language.Provider>
    )
  );
}
