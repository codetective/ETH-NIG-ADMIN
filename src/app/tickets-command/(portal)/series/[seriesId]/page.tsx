import Link from 'next/link';
import { unstable_rethrow } from 'next/navigation';
import { ticketsApiGet } from '@/tickets-portal/lib/tickets-api.server';
import type { AdminEvent, Paginated } from '@/tickets-portal/types/admin-events';
import type { AdminSeries } from '@/tickets-portal/types/admin-series';
import { fetchEditionOptions } from '@/tickets-portal/data/series-read';
import { eventConsoleHref } from '@/tickets-portal/lib/event-console';
import { normalizeDocumentId } from '@/tickets-portal/lib/mongo-json';
import { formatInZone } from '@/tickets-portal/lib/zoned-time';
import {
  ADMIN_PAGE_SIZE,
  parseListParams,
  redirectIfPastLastPage,
  toQuery,
  type ListSearchParams,
} from '@/tickets-portal/lib/list-params';
import { Pagination } from '@/tickets-portal/components/ui/Pagination';
import { TableCard, tableRow, tableTd as td, tableTh as th } from '@/tickets-portal/components/ui/TableCard';
import { TicketsLoadError } from '@/tickets-portal/components/TicketsLoadError';
import {
  EditSeriesForm,
  MakeCurrentButton,
  NextEditionForm,
} from '@/tickets-portal/components/series/SeriesForms';

export const dynamic = 'force-dynamic';

export default async function SeriesDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ seriesId: string }>;
  searchParams: Promise<ListSearchParams>;
}) {
  const id = normalizeDocumentId((await params).seriesId);
  const { page } = parseListParams(await searchParams, []);
  const basePath = `/tickets-command/series/${id}`;

  let series: AdminSeries;
  let editions: Paginated<AdminEvent>;
  let sources: Awaited<ReturnType<typeof fetchEditionOptions>>;
  try {
    [series, editions, sources] = await Promise.all([
      ticketsApiGet<AdminSeries>(`/admin/series/${id}`),
      ticketsApiGet<Paginated<AdminEvent>>(
        `/admin/events${toQuery({ seriesId: id, page, limit: ADMIN_PAGE_SIZE })}`,
      ),
      fetchEditionOptions(id),
    ]);
  } catch (e) {
    unstable_rethrow(e);
    return (
      <TicketsLoadError title="Could not load series" message={e instanceof Error ? e.message : 'Request failed'} />
    );
  }
  redirectIfPastLastPage(basePath, page, ADMIN_PAGE_SIZE, editions.total);
  const currentId = series.currentEditionId ? normalizeDocumentId(series.currentEditionId) : null;

  return (
    <div className="space-y-8">
      <div>
        <Link href="/tickets-command/series" className="text-[14px] text-stone-600 hover:text-stone-900">
          ← Event series
        </Link>
        <h1 className="mt-4 text-[28px] font-semibold tracking-tight text-stone-900">{series.name}</h1>
        <p className="mt-1 font-mono text-[13px] text-stone-500">{series.slug}</p>
      </div>

      <EditSeriesForm key={series.updatedAt} series={{ ...series, _id: id }} />

      <section className="space-y-3">
        <h2 className="text-[18px] font-semibold text-stone-900">Editions</h2>
        <TableCard
          isEmpty={editions.data.length === 0}
          empty={
            <p className="p-12 text-center text-stone-500">
              No editions yet.{' '}
              <Link href={`/tickets-command/events-v2/new?seriesId=${id}`} className="underline">
                Create the first event
              </Link>
            </p>
          }
          minWidth="min-w-[640px]"
          head={
            <>
              <th className={th}>Name</th>
              <th className={th}>Edition</th>
              <th className={th}>Status</th>
              <th className={th}>Dates</th>
              <th className={`${th} text-right`}>Current</th>
            </>
          }
        >
          {editions.data.map((ev) => {
            const eventId = normalizeDocumentId(ev._id);
            const timeZone = ev.timezone ?? 'Africa/Lagos';
            return (
              <tr key={eventId} className={tableRow}>
                <td className={`${td} font-medium text-stone-900`}>
                  <Link href={eventConsoleHref(eventId)} prefetch={false} className="hover:underline">
                    {ev.name}
                  </Link>
                </td>
                <td className={`${td} font-mono text-[13px]`}>{ev.editionKey}</td>
                <td className={`${td} capitalize`}>{ev.status}</td>
                <td className={`${td} text-[13px]`}>
                  {formatInZone(ev.startsAt, timeZone, false)} – {formatInZone(ev.endsAt, timeZone, false)}
                </td>
                <td className={`${td} text-right`}>
                  {eventId === currentId ? (
                    <span className="inline-flex rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
                      Current
                    </span>
                  ) : ev.status === 'published' ? (
                    <MakeCurrentButton seriesId={id} eventId={eventId} />
                  ) : null}
                </td>
              </tr>
            );
          })}
        </TableCard>
        <Pagination basePath={basePath} page={page} limit={ADMIN_PAGE_SIZE} total={editions.total} />
      </section>

      {sources.length > 0 ? (
        <section className="space-y-3">
          <h2 className="text-[18px] font-semibold text-stone-900">Create next edition</h2>
          <NextEditionForm seriesId={id} editions={sources} />
        </section>
      ) : null}
    </div>
  );
}
