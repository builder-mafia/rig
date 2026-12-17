import { NextResponse } from 'next/server';

const releases = 'https://github.com/builder-mafia/rig/releases';
type Asset = { name: string; browser_download_url: string };

// Resolve only on download. The updater tarball and the DMG have different names.
export async function GET() {
  try {
    const response = await fetch(
      'https://api.github.com/repos/builder-mafia/rig/releases/latest',
      {
        next: { revalidate: 3600 },
        headers: { Accept: 'application/vnd.github+json' },
        signal: AbortSignal.timeout(4000),
      },
    );
    if (response.ok) {
      const { assets }: { assets: Asset[] } = await response.json();
      const dmg = assets.find(
        asset =>
          /^Rig_[\d.]+_aarch64\.dmg$/.test(asset.name) &&
          asset.browser_download_url.startsWith(`${releases}/download/`),
      );
      if (dmg) return NextResponse.redirect(dmg.browser_download_url, 302);
    }
  } catch {
    // The release page is also usable if GitHub's API is unavailable.
  }
  return NextResponse.redirect(`${releases}/latest`, 302);
}
