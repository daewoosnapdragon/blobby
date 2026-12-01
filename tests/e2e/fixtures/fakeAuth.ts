// A stand-in for Supabase Auth, just enough for a teacher to be signed in during e2e tests: GET /auth/v1/user answers
// with the teacher's user for one known token. playwright.config.ts points the app's SUPABASE_URL here and puts
// E2E_TEACHER.email on TEACHER_EMAILS. Nothing listens unless a spec starts it, so other specs still see no session.
import http from 'node:http';
import type { BrowserContext } from '@playwright/test';
import { createServerClient } from '@supabase/ssr';

export const E2E_AUTH_PORT = 3101;
export const E2E_AUTH_URL = `http://localhost:${E2E_AUTH_PORT}`;
export const E2E_ANON_KEY = 'e2e-anon-key-not-real';
export const E2E_TEACHER = { id: '00000000-0000-4000-8000-0000000000a1', email: 'e2e-teacher@example.test', name: 'Ms. Test' };

const b64url = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
// Unsigned: only this fake server reads it. exp far ahead, so the client never tries to refresh.
const TOKEN = `${b64url({ alg: 'HS256', typ: 'JWT' })}.${b64url({
  sub: E2E_TEACHER.id, email: E2E_TEACHER.email, aud: 'authenticated', role: 'authenticated', exp: 4102444800,
})}.e2e-not-signed`;

const USER = {
  id: E2E_TEACHER.id, aud: 'authenticated', role: 'authenticated', email: E2E_TEACHER.email,
  app_metadata: { provider: 'email' }, user_metadata: { name: E2E_TEACHER.name },
  created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z',
};

export async function startFakeAuth(): Promise<http.Server> {
  const server = http.createServer((req, res) => {
    const ok = req.method === 'GET' && req.url?.startsWith('/auth/v1/user') && req.headers.authorization === `Bearer ${TOKEN}`;
    res.writeHead(ok ? 200 : 401, { 'content-type': 'application/json' });
    res.end(JSON.stringify(ok ? USER : { code: 401, msg: 'invalid token' }));
  });
  await new Promise<void>((resolve, reject) => server.once('error', reject).listen(E2E_AUTH_PORT, resolve));
  return server;
}

/** Signs the browser context in as E2E_TEACHER: the session cookies exactly as @supabase/ssr writes them. */
export async function signInTeacher(context: BrowserContext, baseURL: string): Promise<void> {
  const jar = new Map<string, string>();
  const supabase = createServerClient(E2E_AUTH_URL, E2E_ANON_KEY, {
    cookies: {
      getAll: () => [...jar].map(([name, value]) => ({ name, value })),
      setAll: (list) => { for (const { name, value } of list) jar.set(name, value); },
    },
  });
  const { error } = await supabase.auth.setSession({ access_token: TOKEN, refresh_token: 'e2e-refresh-not-real' });
  if (error) throw error;
  await context.addCookies([...jar].map(([name, value]) => ({ name, value, url: baseURL })));
}
