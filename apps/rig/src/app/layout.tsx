import type { Metadata } from 'next';
import 'pretendard/dist/web/variable/pretendardvariable.css';
import '@fontsource/ibm-plex-mono/latin-400.css';
import '@fontsource/ibm-plex-mono/latin-500.css';
import '@fontsource/ibm-plex-mono/latin-700.css';
import './globals.css';

export const metadata: Metadata = {
  title: 'Rig',
  description: 'Local AI Skills Manager',
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang='ko'>
      <body>{children}</body>
    </html>
  );
}
