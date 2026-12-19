// Uploads a shop product image to Cloudflare R2 for a signed-in shop admin and returns its public URL.
// Secrets: R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY; optional R2_BUCKET, R2_PUBLIC_BASE_URL.
// Request: POST with the raw image as the body and the user's Authorization header.
import { AwsClient } from 'npm:aws4fetch@1.0.20';
import { createClient } from 'npm:@supabase/supabase-js@2.118.0';
import { MAX_IMAGE_BYTES, sniffImageType } from './image-type.ts';

const ALLOWED_ORIGINS = new Set(['https://essportsbd.com', 'https://www.essportsbd.com', 'http://localhost:3000']);
const bucket = Deno.env.get('R2_BUCKET') ?? 'es-sports-downloads';
const publicBase = (Deno.env.get('R2_PUBLIC_BASE_URL') ?? 'https://downloads.essportsbd.com').replace(/\/$/, '');
const accountId = Deno.env.get('R2_ACCOUNT_ID');
const r2 = new AwsClient({
  accessKeyId: Deno.env.get('R2_ACCESS_KEY_ID') ?? '',
  secretAccessKey: Deno.env.get('R2_SECRET_ACCESS_KEY') ?? '',
  service: 's3',
  region: 'auto',
});

Deno.serve(async (request) => {
  const origin = request.headers.get('Origin') ?? '';
  const cors: Record<string, string> = ALLOWED_ORIGINS.has(origin)
    ? {
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      Vary: 'Origin',
    }
    : {};
  const reply = (status: number, body: Record<string, unknown>) => Response.json(body, { status, headers: cors });

  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
  if (request.method !== 'POST') return reply(405, { message: 'Method not allowed' });
  if (!accountId) return reply(500, { message: 'Image uploads are not configured' });

  // Runs as the caller, so admin.is_admin() sees their auth.uid(); a bad or missing token fails here.
  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: request.headers.get('Authorization') ?? '' } },
  });
  const admin = await supabase.schema('admin').rpc('is_admin');
  if (admin.error || admin.data !== true) return reply(403, { message: 'Only shop admins can upload images' });

  const declared = Number(request.headers.get('Content-Length') ?? 0);
  if (declared > MAX_IMAGE_BYTES) return reply(413, { message: 'Image must be 5 MB or smaller' });
  const bytes = new Uint8Array(await request.arrayBuffer());
  if (bytes.length === 0 || bytes.length > MAX_IMAGE_BYTES) {
    return reply(413, { message: 'Image must be 5 MB or smaller' });
  }
  const type = sniffImageType(bytes);
  if (!type) return reply(415, { message: 'Only JPEG, PNG or WebP images are supported' });

  // Never overwritten or deleted: order lines keep pointing at the image a buyer saw.
  const key = `shop/products/${crypto.randomUUID()}.${type.ext}`;
  const put = await r2.fetch(`https://${accountId}.r2.cloudflarestorage.com/${bucket}/${key}`, {
    method: 'PUT',
    body: bytes,
    headers: { 'Content-Type': type.mime, 'Cache-Control': 'public, max-age=31536000, immutable' },
  });
  if (!put.ok) {
    console.error('R2 upload failed', put.status, await put.text());
    return reply(502, { message: 'Could not store the image. Try again.' });
  }
  return reply(200, { url: `${publicBase}/${key}` });
});
