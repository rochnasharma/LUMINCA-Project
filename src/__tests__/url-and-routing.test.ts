import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { signInWithSupabase } from '../lib/auth.ts';
import {
  buildSafeBrandStoragePath,
  normalizeBrandStoragePath,
  upsertUserSettingsInDb,
} from '../lib/database.ts';
import {
  getSupabaseClient,
  getSupabaseConfig,
  isSupabaseConfigured,
  normalizeSupabaseProjectUrl,
  resetSupabaseClientForTests,
} from '../lib/supabase.ts';

test('normalizeSupabaseProjectUrl strips /rest/v1/, /auth/v1, /storage/v1, quotes, and query params', () => {
  const restUrl = normalizeSupabaseProjectUrl(
    'https://jzpoqukhlvygnneaaknv.supabase.co/rest/v1/',
  );
  assert.equal(restUrl.url, 'https://jzpoqukhlvygnneaaknv.supabase.co');
  assert.equal(restUrl.wasCorrected, true);
  assert.ok(restUrl.warning?.includes('Normalized VITE_SUPABASE_URL'));

  const authUrl = normalizeSupabaseProjectUrl(
    '  "https://proj.supabase.co/auth/v1/callback?code=abc#frag"  ',
  );
  assert.equal(authUrl.url, 'https://proj.supabase.co');
  assert.equal(authUrl.wasCorrected, true);

  const storageUrl = normalizeSupabaseProjectUrl(
    'https://proj.supabase.co/storage/v1/object/public/bucket',
  );
  assert.equal(storageUrl.url, 'https://proj.supabase.co');
  assert.equal(storageUrl.wasCorrected, true);

  const cleanUrl = normalizeSupabaseProjectUrl('https://proj.supabase.co');
  assert.equal(cleanUrl.url, 'https://proj.supabase.co');
  assert.equal(cleanUrl.wasCorrected, false);
  assert.equal(cleanUrl.warning, undefined);
});

test('Invalid, placeholder, or literal undefined Supabase URLs fail closed cleanly', () => {
  for (const badUrl of [
    '',
    'undefined',
    'null',
    'proj.supabase.co',
    'ftp://proj.supabase.co',
    'https://your-project-id.supabase.co',
  ]) {
    const res = normalizeSupabaseProjectUrl(badUrl);
    assert.equal(res.url, '', `Expected empty URL for "${badUrl}"`);
    assert.ok(res.invalidReason, `Expected invalidReason for "${badUrl}"`);
    assert.equal(
      isSupabaseConfigured({ url: badUrl, anonKey: 'sb_publishable_valid' }),
      false,
    );
    assert.equal(
      getSupabaseClient({ url: badUrl, anonKey: 'sb_publishable_valid' }),
      null,
    );
  }
});

test('getSupabaseClient initialized from URL with /rest/v1/ sends requests to valid /auth/v1 and /rest/v1 paths', async () => {
  resetSupabaseClientForTests();
  const capturedUrls: string[] = [];
  const originalFetch = globalThis.fetch;

  globalThis.fetch = (async (input: string | URL | Request) => {
    const u =
      typeof input === 'string'
        ? input
        : input instanceof URL
          ? input.toString()
          : input.url;
    capturedUrls.push(u);

    if (u.includes('/auth/v1/token')) {
      return new Response(
        JSON.stringify({
          access_token: 'tok-123',
          refresh_token: 'ref-123',
          expires_in: 3600,
          user: {
            id: '11111111-1111-4111-8111-111111111111',
            email: 'student@luminca.app',
            user_metadata: { full_name: 'Student' },
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }

    return new Response(JSON.stringify([]), {
      status: 201,
      headers: { 'Content-Type': 'application/json' },
    });
  }) as typeof fetch;

  try {
    const override = {
      url: 'https://demo.supabase.co/rest/v1/',
      anonKey: 'sb_publishable_test_key',
    };
    const cfg = getSupabaseConfig(override);
    assert.equal(cfg.url, 'https://demo.supabase.co');

    const signRes = await signInWithSupabase(
      {
        email: 'student@luminca.app',
        password: 'Password123!',
        rememberMe: true,
      },
      override,
    );
    assert.equal(signRes.ok, true);

    const dbRes = await upsertUserSettingsInDb(
      '11111111-1111-4111-8111-111111111111',
      {
        theme: 'dark',
        soundEnabled: true,
        welcomeDisabled: false,
        returningVisitMode: 'short',
        notificationEnabled: true,
        weeklyGoalMinutes: 180,
      },
      override,
    );
    assert.equal(dbRes.ok, true);

    assert.ok(
      capturedUrls.some((u) => u.startsWith('https://demo.supabase.co/auth/v1/token')),
    );
    assert.ok(
      capturedUrls.some((u) => u.startsWith('https://demo.supabase.co/rest/v1/user_settings')),
    );
    assert.ok(
      capturedUrls.every((u) => !u.includes('/rest/v1/rest/') && !u.includes('/rest/v1/auth/')),
      `Unexpected duplicated path in ${JSON.stringify(capturedUrls)}`,
    );
  } finally {
    globalThis.fetch = originalFetch;
    resetSupabaseClientForTests();
  }
});

test('Friendly error diagnostics handle server "Invalid path specified in request URL" cleanly', async () => {
  resetSupabaseClientForTests();
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async () =>
    new Response(
      JSON.stringify({ message: 'Invalid path specified in request URL' }),
      { status: 404, headers: { 'Content-Type': 'application/json' } },
    )) as typeof fetch;

  try {
    const override = {
      url: 'https://demo.supabase.co',
      anonKey: 'sb_publishable_test_key',
    };
    const authRes = await signInWithSupabase(
      {
        email: 'student@luminca.app',
        password: 'Password123!',
        rememberMe: false,
      },
      override,
    );
    assert.equal(authRes.ok, false);
    if (!authRes.ok) {
      assert.ok(authRes.error.includes('VITE_SUPABASE_URL'));
    }

    const dbRes = await upsertUserSettingsInDb(
      '11111111-1111-4111-8111-111111111111',
      {
        theme: 'dark',
        soundEnabled: true,
        welcomeDisabled: false,
        returningVisitMode: 'short',
        notificationEnabled: true,
        weeklyGoalMinutes: 180,
      },
      override,
    );
    assert.equal(dbRes.ok, false);
    assert.ok(dbRes.error?.includes('VITE_SUPABASE_URL'));
  } finally {
    globalThis.fetch = originalFetch;
    resetSupabaseClientForTests();
  }
});

test('Storage object path builders prevent traversal, leading slashes, and unsafe extensions', () => {
  assert.equal(
    normalizeBrandStoragePath('/user-1//../logo-light.png'),
    'user-1/logo-light.png',
  );
  const generated = buildSafeBrandStoragePath('user-abc_123', 'dark', {
    name: 'brand-logo.SVG',
    type: 'image/svg+xml',
  });
  assert.ok(generated);
  assert.match(generated, /^user-abc_123\/logo-dark-\d+\.svg$/);
  assert.equal(buildSafeBrandStoragePath('///', 'light', { name: 'a.png' }), null);
});

test('Vercel SPA rewrite, SW bypass routes, and .env.local base URL config are valid', () => {
  const vercelRaw = fs.readFileSync(path.resolve('vercel.json'), 'utf8');
  const vercelCfg = JSON.parse(vercelRaw) as {
    rewrites: Array<{ source: string; destination: string }>;
  };
  assert.equal(vercelCfg.rewrites[0]?.destination, '/index.html');
  assert.ok(vercelCfg.rewrites[0]?.source.includes('favicon\\.ico'));

  const swSrc = fs.readFileSync(path.resolve('public/sw.js'), 'utf8');
  assert.ok(swSrc.includes("url.pathname.startsWith('/storage/')"));
  assert.ok(swSrc.includes("url.pathname.startsWith('/rest/')"));
  assert.ok(swSrc.includes("url.pathname.startsWith('/auth/')"));

  const envLocalPath = path.resolve('.env.local');
  if (fs.existsSync(envLocalPath)) {
    const envLocal = fs.readFileSync(envLocalPath, 'utf8');
    const match = /^VITE_SUPABASE_URL=(.+)$/m.exec(envLocal);
    if (match) {
      assert.ok(!match[1].includes('/rest/v1'));
      assert.ok(!match[1].includes('/auth/v1'));
    }
  }
});
