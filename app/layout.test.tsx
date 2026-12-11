// @vitest-environment node
//
// Node environment on purpose: next-themes only emits the `nonce` attribute
// when `window` is undefined (on the client it renders `nonce=""` to avoid a
// hydration mismatch), so the real server output can't be observed in jsdom.
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const request = vi.hoisted(() => ({ headers: new Headers() }));

vi.mock('next/headers', () => ({
  headers: () => Promise.resolve(request.headers),
}));

// next/font/google only works through the Next.js compiler.
vi.mock('next/font/google', () => ({
  Inter: () => ({ variable: 'font-sans-test' }),
  JetBrains_Mono: () => ({ variable: 'font-mono-test' }),
}));

vi.mock('./globals.css', () => ({}));

// Client components that need the App Router or browser APIs. They are not
// what this test is about; ThemeProvider and next-themes stay real.
vi.mock('@/components/app/network-status-toast', () => ({ NetworkStatusToast: () => null }));
vi.mock('@/components/app/service-worker-register', () => ({ ServiceWorkerRegister: () => null }));
vi.mock('@/components/auth/hash-session-handler', () => ({ HashSessionHandler: () => null }));
vi.mock('@/components/ui/sonner', () => ({ Toaster: () => null }));

import RootLayout from './layout';

async function renderScriptTags(): Promise<string[]> {
  const html = renderToStaticMarkup(await RootLayout({ children: null }));
  return html.match(/<script\b[^>]*>/gu) ?? [];
}

describe('RootLayout CSP nonce', () => {
  beforeEach(() => {
    request.headers = new Headers();
  });

  it('puts the x-nonce request header on the next-themes inline script', async () => {
    request.headers = new Headers({ 'x-nonce': 'dGVzdC1ub25jZQ==' });

    // The theme script is the only <script> the layout itself renders; with
    // `script-src 'nonce-...' 'strict-dynamic'` it is blocked without the nonce.
    expect(await renderScriptTags()).toEqual(['<script nonce="dGVzdC1ub25jZQ==">']);
  });

  it('renders without a nonce when the header is absent (path outside the middleware matcher)', async () => {
    expect(await renderScriptTags()).toEqual(['<script>']);
  });
});
