import Link from 'next/link';
import { unstable_rethrow } from 'next/navigation';
import { ticketsApiGet } from '@/tickets-portal/lib/tickets-api.server';
import type { Paginated } from '@/tickets-portal/types/admin-events';
import type { AdminSeries } from '@/tickets-portal/types/admin-series';
import { normalizeDocumentId } from '@/tickets-portal/lib/mongo-json';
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
import { CreateSeriesForm } from '@/tickets-portal/components/series/SeriesForms';

export const dynamic = 'force-dynamic';

const BASE_PATH = '/tickets-command/series';

export default async function SeriesListPage({ searchParams }: { searchParams: Promise<ListSearchParams> }) {
  const { page } = parseListParams(await searchParams, []);
  let result: Paginated<AdminSeries> | null = null;
  let loadError: string | null = null;
  try {
    result = await ticketsApiGet<Paginated<AdminSeries>>(
      `/admin/series${toQuery({ page, limit: ADMIN_PAGE_SIZE })}`,
    );
  } catch (e) {
    unstable_rethrow(e);
    loadError = e instanceof Error ? e.message : 'Failed to load series';
  }
  if (result) redirectIfPastLastPage(BASE_PATH, page, ADMIN_PAGE_SIZE, result.total);

  return (
    <div className="space-y-8">
      <header className="space-y-1">
        <h1 className="text-[28px] font-semibold tracking-tight text-stone-900">Event series</h1>
        <p className="text-[15px] text-stone-500">Recurring events; each yearly edition is an ordinary event.</p>
      </header>

      {result ? (
        <div className="space-y-4">
          <TableCard
            isEmpty={result.data.length === 0}
            empty={<p className="p-12 text-center text-stone-400">No series yet.</p>}
            minWidth="min-w-[320px]"
            head={
              <>
                <th className={th}>Name</th>
                <th className={th}>Slug</th>
                <th className={th}>Short code</th>
              </>
            }
          >
            {result.data.map((s) => {
              const id = normalizeDocumentId(s._id);
              return (
                <tr key={id} className={tableRow}>
                  <td className={`${td} font-medium text-stone-900`}>
                    <Link href={`${BASE_PATH}/${id}`} prefetch={false} className="hover:underline">
                      {s.name}
                    </Link>
                  </td>
                  <td className={`${td} font-mono text-[13px]`}>{s.slug}</td>
                  <td className={`${td} font-mono text-[13px]`}>{s.shortCode}</td>
                </tr>
              );
            })}
          </TableCard>
          <Pagination basePath={BASE_PATH} page={page} limit={ADMIN_PAGE_SIZE} total={result.total} />
        </div>
      ) : (
        <TicketsLoadError title="Could not load series" message={loadError ?? ''} />
      )}

      <section className="space-y-3">
        <h2 className="text-[18px] font-semibold text-stone-900">New series</h2>
        <CreateSeriesForm />
      </section>
    </div>
  );
}
