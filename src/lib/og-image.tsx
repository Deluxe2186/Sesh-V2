// Link preview image for a spot (WhatsApp, Telegram, X, iMessage...).
//
// Deliberately static per spot: name, area, cover photo and branding only.
// No live counts, because chat apps cache these images for days and a stale
// "5 skating now" would be wrong almost every time it is seen.

import { createClient } from '@supabase/supabase-js';
import jpeg from 'jpeg-js';
import { ImageResponse } from 'next/server';
import { PNG } from 'pngjs';

export const OG_SIZE = { width: 1200, height: 630 };
export const OG_ALT = 'A skate spot on Sesh';
export const OG_CONTENT_TYPE = 'image/jpeg';

const ACCENT = '#FF5A1F';
const FONT_URL =
  'https://fonts.gstatic.com/s/spacegrotesk/v22/V8mQoQDjQSkFtoMM3T6r8E7mF71Q-gOoraIAEj4PVksj.ttf';

async function fetchWithTimeout(url: string, ms: number): Promise<Response | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    const res = await fetch(url, { signal: controller.signal });
    return res.ok ? res : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function loadFont(): Promise<ArrayBuffer | null> {
  const res = await fetchWithTimeout(FONT_URL, 3000);
  return res ? res.arrayBuffer() : null;
}

/** The cover photo as a data URL, or null if it can't be drawn. */
async function loadPhoto(url: string): Promise<string | null> {
  const res = await fetchWithTimeout(url, 4000);
  if (!res) return null;
  const type = res.headers.get('content-type') ?? '';
  // The image renderer reads JPEG and PNG; uploads are JPEG.
  if (!/^image\/(jpeg|png)/.test(type)) return null;
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.byteLength > 5 * 1024 * 1024) return null;
  return `data:${type.split(';')[0]};base64,${buf.toString('base64')}`;
}

interface SpotCard {
  name: string;
  area: string;
  photo: { url: string; focusX: number; focusY: number } | null;
}

async function loadSpot(id: string): Promise<SpotCard | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return null;

  // Public key, no cookies: the image must be the same for everyone.
  const supabase = createClient(url, key, { auth: { persistSession: false } });
  const { data: spot } = await supabase
    .from('spots')
    .select('name, area, status')
    .eq('id', id)
    .maybeSingle();
  if (!spot || spot.status !== 'approved') return null;

  // Same cover as the spot page: the first image. Photos of approved spots
  // are the only ones the public key can read.
  const withCrop = await supabase
    .from('spot_media')
    .select('path, focus_x, focus_y')
    .eq('spot_id', id)
    .eq('kind', 'image')
    .order('position', { ascending: true, nullsFirst: false })
    .order('created_at')
    .limit(1);
  let row = withCrop.data?.[0] as
    | { path: string; focus_x?: number | null; focus_y?: number | null }
    | undefined;
  if (withCrop.error) {
    const plain = await supabase
      .from('spot_media')
      .select('path')
      .eq('spot_id', id)
      .eq('kind', 'image')
      .order('created_at')
      .limit(1);
    row = plain.data?.[0] as { path: string } | undefined;
  }

  return {
    name: spot.name as string,
    area: spot.area as string,
    photo: row
      ? {
          url: supabase.storage.from('spot-media').getPublicUrl(row.path).data.publicUrl,
          focusX: Number(row.focus_x ?? 50),
          focusY: Number(row.focus_y ?? 50),
        }
      : null,
  };
}

export async function renderSpotOgImage(id: string): Promise<Response> {
  const [spot, font] = await Promise.all([loadSpot(id).catch(() => null), loadFont()]);
  const photo = spot?.photo ? await loadPhoto(spot.photo.url) : null;

  const name = spot?.name ?? 'Sesh';
  const subtitle = spot ? `${spot.area}, Lagos` : 'Live skate spots in Lagos';
  const nameSize = name.length > 28 ? 64 : name.length > 18 ? 80 : 96;
  const family = font ? 'Space Grotesk' : undefined;

  const png = new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          position: 'relative',
          backgroundColor: '#111111',
          color: '#F4F4F5',
          fontFamily: family,
        }}
      >
        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text
          <img
            src={photo}
            width={OG_SIZE.width}
            height={OG_SIZE.height}
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              objectPosition: `${spot?.photo?.focusX ?? 50}% ${spot?.photo?.focusY ?? 50}%`,
            }}
          />
        ) : (
          <div
            style={{
              position: 'absolute',
              right: -120,
              top: -120,
              width: 560,
              height: 560,
              borderRadius: 9999,
              border: `72px solid ${ACCENT}`,
              opacity: 0.9,
              display: 'flex',
            }}
          />
        )}
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            width: '100%',
            height: '100%',
            display: 'flex',
            backgroundImage: photo
              ? 'linear-gradient(180deg, rgba(0,0,0,0.45) 0%, rgba(0,0,0,0.05) 30%, rgba(0,0,0,0.55) 55%, rgba(0,0,0,0.92) 100%)'
              : 'linear-gradient(180deg, rgba(17,17,17,0) 0%, rgba(17,17,17,0.6) 100%)',
          }}
        />
        <div
          style={{
            position: 'relative',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            width: '100%',
            height: '100%',
            padding: '56px 64px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <div
              style={{ width: 22, height: 22, borderRadius: 9999, backgroundColor: ACCENT, display: 'flex' }}
            />
            <div style={{ fontSize: 44, fontWeight: 700, letterSpacing: -1, display: 'flex' }}>
              Sesh
            </div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div
              style={{
                fontSize: nameSize,
                fontWeight: 700,
                lineHeight: 1.05,
                letterSpacing: -2,
                display: 'flex',
                maxWidth: 1000,
              }}
            >
              {name}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 16, fontSize: 34 }}>
              <div style={{ display: 'flex', color: ACCENT, fontWeight: 700 }}>{subtitle}</div>
              <div style={{ display: 'flex', opacity: 0.75 }}>· See when it&apos;s busy</div>
            </div>
          </div>
        </div>
      </div>
    ),
    {
      ...OG_SIZE,
      fonts: font ? [{ name: 'Space Grotesk', data: font, weight: 700, style: 'normal' }] : undefined,
    }
  );

  // A photo card as PNG is well over 1 MB, and WhatsApp drops previews that
  // heavy. Re-encode as JPEG (pure JS, nothing native to ship to Netlify).
  const decoded = PNG.sync.read(Buffer.from(await png.arrayBuffer()));
  const encoded = jpeg.encode(
    { data: decoded.data, width: decoded.width, height: decoded.height },
    82
  );

  return new Response(new Uint8Array(encoded.data), {
    headers: {
      'content-type': OG_CONTENT_TYPE,
      // Static per spot; refresh daily so a new cover photo shows up.
      'cache-control': 'public, max-age=86400, s-maxage=86400, stale-while-revalidate=604800',
    },
  });
}
