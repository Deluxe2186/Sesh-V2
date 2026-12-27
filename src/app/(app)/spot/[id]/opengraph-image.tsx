import { OG_ALT, OG_SIZE, renderSpotOgImage } from '@/lib/og-image';

export const alt = OG_ALT;
export const size = OG_SIZE;
export const contentType = 'image/jpeg';
// Static per spot (no live counts); rebuilt at most once a day.
export const revalidate = 86400;

export default function Image({ params }: { params: { id: string } }) {
  return renderSpotOgImage(params.id);
}
