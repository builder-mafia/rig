import type { Metadata } from 'next';
import { Head } from 'nextra/components';
import type { ReactNode } from 'react';
import appleIcon from '../../rig/src-tauri/icons/ios/AppIcon-60x60@3x.png';
import mark from '../../rig/src-tauri/icons/mark.svg';
import { DevTools } from './DevTools';
import { LanguageProvider } from './LanguageProvider';
import { getRequestLocale } from './locale-server';
import './globals.css';

export const metadata: Metadata = {
  title: { default: 'Rig', template: '%s | Rig' },
  description: 'Find, edit and restore AI skills on your Mac.',
  icons: {
    icon: [
      { url: '/favicon.ico', type: 'image/x-icon' },
      { url: mark.src, type: 'image/svg+xml', sizes: 'any' },
    ],
    apple: { url: appleIcon.src, sizes: '180x180' },
  },
};

export default async function RootLayout({
  children,
}: {
  children: ReactNode;
}) {
  const locale = await getRequestLocale();
  return (
    <html lang={locale} dir='ltr' suppressHydrationWarning>
      <Head />
      <body>
        <LanguageProvider locale={locale}>{children}</LanguageProvider>
        <DevTools />
      </body>
    </html>
  );
}
