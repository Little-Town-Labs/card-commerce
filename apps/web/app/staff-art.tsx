'use client';
import { useEffect, useState, type ReactNode } from 'react';
import { can, catalogUrl, type StaffImage, type Workspace } from '@card/contracts';
import { request, useStore } from './ui';

type ArtMap = Record<string, StaffImage>;
const empty: ArtMap = {};

export function useInventoryArt(ids: string[]) {
  const { data } = useStore();
  const [loaded, set] = useState<{ workspace: Workspace; key: string; art: ArtMap }>();
  const key = can(data.member.role, 'catalog') ? ids.join(',') : '';
  useEffect(() => {
    if (!key) return;
    let active = true;
    request<(StaffImage & { sku: string })[]>(
      '/card-data/artwork?ids=' + encodeURIComponent(key),
      undefined,
      {},
      data,
    )
      .then((rows) => {
        if (active)
          set({ workspace: data, key, art: Object.fromEntries(rows.map((row) => [row.sku, row])) });
      })
      .catch(() => {
        if (active) set(undefined);
      });
    return () => {
      active = false;
    };
  }, [key, data]);
  return key && loaded?.workspace === data && loaded.key === key ? loaded.art : empty;
}

export function StaffArt({
  image,
  name,
  size,
  fallback = null,
}: {
  image?: { p: number; imageUrl: string | null };
  name: string;
  size: number;
  fallback?: ReactNode;
}) {
  const [failed, setFailed] = useState('');
  const url = image?.imageUrl;
  if (!url || url !== catalogUrl(image.p) || failed === url) return fallback;
  return (
    <img
      className="staffArt"
      alt={name + ' · catalog artwork'}
      key={url}
      width={size}
      height={size}
      src={url}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setFailed(url)}
    />
  );
}
