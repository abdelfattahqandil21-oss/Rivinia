import type { CollectionKey } from '@rivinia/core';

export function normalizeSearchText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{M}|ـ/gu, '')
    .replace(/[أإآٱ]/gu, 'ا')
    .toLowerCase();
}

export function prepareLocalSearch<T extends { key: CollectionKey; label: string }>(
  options: readonly T[],
): (query: string) => readonly T[] {
  const labels = options.map(({ label }) => normalizeSearchText(label));
  return (query) => {
    const term = normalizeSearchText(query.trim());
    return term === '' ? options : options.filter((_, index) => labels[index]?.includes(term));
  };
}
