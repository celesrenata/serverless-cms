import type { Content, Media } from '../types';

// Inline SVG data URI placeholder (neutral gray photo icon) so album covers
// that fail to load don't render as broken images.
export const PLACEHOLDER_IMAGE =
  'data:image/svg+xml;charset=utf-8,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300" viewBox="0 0 400 300"><rect width="400" height="300" fill="%23e5e7eb"/><g fill="none" stroke="%239ca3af" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"><rect x="140" y="105" width="120" height="90" rx="10"/><circle cx="172" cy="137" r="10"/><path d="M150 185l30-30 25 25 20-20 25 25"/></g></svg>`,
  );

export interface GalleryAlbumCardModel {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  imageCount: number;
  coverUrl: string;
  coverAlt: string;
}

export type SwipeDirection = 'left' | 'right' | 'none';

export interface SwipeInput {
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  threshold: number;
}

export function getNextIndex(current: number, total: number): number {
  return Math.min(current + 1, total - 1);
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function getPreviousIndex(current: number, _total: number): number {
  return Math.max(current - 1, 0);
}

export function isAtStart(index: number): boolean {
  return index === 0;
}

export function isAtEnd(index: number, total: number): boolean {
  return index === total - 1;
}

export function toAlbumCard(content: Content): GalleryAlbumCardModel {
  const media: Media[] = content.metadata.media ?? [];
  const coverMedia = media[0];

  return {
    id: content.id,
    title: content.title,
    slug: content.slug,
    excerpt: content.excerpt,
    imageCount: media.length,
    coverUrl: coverMedia?.thumbnails?.large ?? coverMedia?.s3_url ?? PLACEHOLDER_IMAGE,
    coverAlt: coverMedia?.metadata?.alt_text ?? content.title,
  };
}

export function detectSwipe(input: SwipeInput): SwipeDirection {
  const dx = input.endX - input.startX;
  const dy = input.endY - input.startY;

  if (Math.abs(dx) > input.threshold && Math.abs(dx) > Math.abs(dy)) {
    return dx < 0 ? 'left' : 'right';
  }

  return 'none';
}

export function formatGalleryTitle(siteTitle: string): string {
  return `Gallery - ${siteTitle}`;
}

export function formatAlbumTitle(albumTitle: string, siteTitle: string): string {
  return `${albumTitle} - Gallery - ${siteTitle}`;
}

export function formatPositionIndicator(index: number, total: number): string {
  return `${index + 1} / ${total}`;
}

export function shouldShowCaption(media: Media): boolean {
  const caption = media.metadata?.caption ?? '';
  if (caption.length > 0) return true;
  const alt = media.metadata?.alt_text ?? '';
  if (alt.length <= 3 || alt === '.') return false;
  if (/^\w+\.\w{2,4}$/.test(alt)) return false;
  if (!alt.includes(' ') && /[_-]/.test(alt)) return false;
  return true;
}
