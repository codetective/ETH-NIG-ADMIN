import { unstable_rethrow } from 'next/navigation';
import { ticketsApiGet } from '@/tickets-portal/lib/tickets-api.server';
import { normalizeDocumentId } from '@/tickets-portal/lib/mongo-json';
import type { AdminEvent, Paginated } from '@/tickets-portal/types/admin-events';
import type { AdminSeries } from '@/tickets-portal/types/admin-series';

/** Must match ticketsethng `PaginationDto` max (100). */
const PAGE_LIMIT = 100;

export type SeriesOption = { id: string; name: string };

async function fetchAll<T>(path: string): Promise<T[]> {
  const out: T[] = [];
  const sep = path.includes('?') ? '&' : '?';
  for (let page = 1; ; page++) {
    const p = await ticketsApiGet<Paginated<T>>(`${path}${sep}page=${page}&limit=${PAGE_LIMIT}`);
    out.push(...p.data);
    if (p.data.length < PAGE_LIMIT || page >= p.pages) return out;
  }
}

/** Every series as a select option; null when loading fails. */
export async function fetchSeriesOptions(): Promise<SeriesOption[] | null> {
  try {
    const all = await fetchAll<AdminSeries>('/admin/series');
    return all.map((s) => ({ id: normalizeDocumentId(s._id), name: s.name }));
  } catch (e) {
    unstable_rethrow(e);
    console.error('[fetchSeriesOptions] could not load series', e);
    return null;
  }
}

export type EditionOption = SeriesOption & { timezone: string };

/** Every edition of a series, latest first (API order). Throws on failure. */
export async function fetchEditionOptions(seriesId: string): Promise<EditionOption[]> {
  const all = await fetchAll<AdminEvent>(`/admin/events?seriesId=${encodeURIComponent(seriesId)}`);
  return all.map((ev) => ({
    id: normalizeDocumentId(ev._id),
    name: ev.editionKey ? `${ev.name} (${ev.editionKey})` : ev.name,
    timezone: ev.timezone ?? 'Africa/Lagos',
  }));
}
