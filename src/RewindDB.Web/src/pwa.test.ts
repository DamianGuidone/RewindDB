import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';

const publicDir = join(process.cwd(), 'public');

it('el manifest es instalable y sus iconos existen', () => {
  const manifest = JSON.parse(readFileSync(join(publicDir, 'manifest.webmanifest'), 'utf-8')) as {
    name: string;
    display: string;
    start_url: string;
    icons: { src: string; sizes: string; purpose?: string }[];
  };

  expect(manifest.name).toBe('RewindDB');
  expect(manifest.display).toBe('standalone');
  expect(manifest.start_url).toBe('/');
  const sizes = manifest.icons.map((icon) => icon.sizes);
  expect(sizes).toContain('192x192');
  expect(sizes).toContain('512x512');
  expect(manifest.icons.some((icon) => icon.purpose === 'maskable')).toBe(true);
  for (const icon of manifest.icons) {
    expect(existsSync(join(publicDir, icon.src.replace(/^\//, ''))), icon.src).toBe(true);
  }
});

it('el service worker nunca cachea la API y las navegaciones van por red (UC-33)', () => {
  const sw = readFileSync(join(publicDir, 'sw.js'), 'utf-8');
  expect(sw).toContain("url.pathname.startsWith('/api/')");
  expect(sw).toContain('rewinddb-v2');
  expect(sw).toContain("event.request.mode === 'navigate'");
});

it('el HTML enlaza el manifest', () => {
  const html = readFileSync(join(process.cwd(), 'index.html'), 'utf-8');
  expect(html).toContain('rel="manifest"');
  expect(html).toContain('theme-color');
});
