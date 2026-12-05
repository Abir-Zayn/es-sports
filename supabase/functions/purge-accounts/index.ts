import { timingSafeEqual } from 'node:crypto';
import { createClient } from 'npm:@supabase/supabase-js@2.118.0';

const secret = Deno.env.get('ACCOUNT_PURGE_SECRET');
const url = Deno.env.get('SUPABASE_URL')!;
const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false, autoRefreshToken: false },
  global: { fetch: (input, init) => fetch(input, { ...init, signal: AbortSignal.timeout(8000) }) },
});
const encoder = new TextEncoder();

async function prepare(user: string) {
  const result = await admin.rpc('prepare_account_purge', { p_user: user });
  if (result.error) throw result.error;
  return result.data === true;
}

async function purge(user: string, stopAt: number) {
  if (!await prepare(user)) return false;
  const objects = await admin.rpc('account_purge_objects', { p_user: user });
  if (objects.error) throw objects.error;
  const assets = objects.data as { bucket: string; path: string; shared_url: string | null }[];
  for (const asset of assets) {
    if (Date.now() >= stopAt) return false;
    const bucket = admin.storage.from(asset.bucket);
    if (asset.shared_url) {
      const hash = await crypto.subtle.digest('SHA-256', encoder.encode(asset.bucket + '/' + asset.path));
      const destination = 'shared/' + Array.from(new Uint8Array(hash), (value) => value.toString(16).padStart(2, '0')).join('');
      const copied = await bucket.copy(asset.path, destination);
      if (copied.error) {
        const existing = await bucket.exists(destination);
        if (!existing.data) throw copied.error;
      }
      const oldSuffix = `${asset.bucket}/${asset.path}`;
      const replacement = asset.shared_url.slice(0, -oldSuffix.length) + `${asset.bucket}/${destination}`;
      const linked = await admin.rpc('relink_purge_asset', {
        p_user: user, p_from: asset.shared_url, p_to: replacement,
      });
      if (linked.error) throw linked.error;
    }
    const removed = await bucket.remove([asset.path]);
    if (removed.error) throw removed.error;
  }
  if (assets.length === 50 || Date.now() >= stopAt) return false;
  const deleted = await admin.auth.admin.deleteUser(user);
  if (deleted.error && deleted.error.code !== 'user_not_found') throw deleted.error;
  return true;
}

Deno.serve(async (request) => {
  if (request.method !== 'POST') return new Response(null, { status: 405 });
  const received = encoder.encode(request.headers.get('X-Purge-Secret') ?? '');
  const expected = encoder.encode(secret ?? '');
  if (!expected.length || received.length !== expected.length || !timingSafeEqual(received, expected)) {
    return new Response(null, { status: 401 });
  }
  const due = await admin.rpc('due_account_purges');
  if (due.error) return Response.json({ message: 'Purge unavailable' }, { status: 500 });
  let purged = 0;
  let failed = 0;
  const stopAt = Date.now() + 40000;
  for (const user of due.data as string[]) {
    if (Date.now() >= stopAt) break;
    try {
      if (await purge(user, stopAt)) purged++;
    } catch {
      failed++;
    }
  }
  if (failed) console.error('Scheduled account purge failed', { failed });
  return Response.json({ purged, failed }, { status: failed ? 500 : 200 });
});
