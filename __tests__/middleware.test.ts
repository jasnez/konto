// @vitest-environment node
import { NextRequest } from 'next/server';
import { describe, expect, it } from 'vitest';
import { middleware } from '@/middleware';

// `NextResponse.next({ request: { headers } })` encodes the headers it forwards
// to the render as `x-middleware-request-<name>` response headers. That is the
// only way to observe them from a unit test.
const FORWARDED_PREFIX = 'x-middleware-request-';

function nonceOf(csp: string | null): string | undefined {
  return /'nonce-([^']+)'/u.exec(csp ?? '')?.[1];
}

// `/` is in PUBLIC_PAGE_PATHS, so the middleware does not call Supabase.
async function runOnLandingPage() {
  const response = await middleware(new NextRequest('http://localhost/'));
  const csp = response.headers.get('content-security-policy');
  return { response, csp, nonce: nonceOf(csp) };
}

describe('middleware CSP nonce', () => {
  it('sends a nonce-based script-src without unsafe-inline', async () => {
    const { csp, nonce } = await runOnLandingPage();

    expect(nonce).toBeTruthy();
    expect(csp?.split('; ')).toContain(`script-src 'self' 'nonce-${nonce ?? ''}' 'strict-dynamic'`);
  });

  it('forwards the same CSP on the request, where Next.js reads the nonce for its own scripts', async () => {
    const { response, csp } = await runOnLandingPage();

    expect(csp).toBeTruthy();
    expect(response.headers.get(`${FORWARDED_PREFIX}content-security-policy`)).toBe(csp);
  });

  it('forwards the nonce as x-nonce for the root layout', async () => {
    const { response, nonce } = await runOnLandingPage();

    expect(nonce).toBeTruthy();
    expect(response.headers.get(`${FORWARDED_PREFIX}x-nonce`)).toBe(nonce);
  });

  it('generates a different nonce for every request', async () => {
    const first = await runOnLandingPage();
    const second = await runOnLandingPage();

    expect(first.nonce).toBeTruthy();
    expect(first.nonce).not.toBe(second.nonce);
  });
});
