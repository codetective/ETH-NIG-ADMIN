'use server';

import { redirect, unstable_rethrow } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import {
  ticketsApiPatch,
  ticketsApiPost,
  ticketsApiPut,
} from '@/tickets-portal/lib/tickets-api.server';
import type { ActionState } from '@/tickets-portal/actions/events';
import type { AdminEvent } from '@/tickets-portal/types/admin-events';
import type { AdminSeries } from '@/tickets-portal/types/admin-series';
import { zonedWallTimeToIso } from '@/tickets-portal/lib/zoned-time';
import { normalizeDocumentId } from '@/tickets-portal/lib/mongo-json';

const text = (formData: FormData, key: string) => String(formData.get(key) ?? '').trim();

export async function createSeriesAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const slug = text(formData, 'slug').toLowerCase();
  const name = text(formData, 'name');
  const shortCode = text(formData, 'shortCode').toUpperCase();
  if (!slug || !name || !shortCode) return { error: 'Name, slug, and short code are required.' };

  let created: AdminSeries;
  try {
    created = await ticketsApiPost<AdminSeries>('/admin/series', { slug, name, shortCode });
  } catch (e) {
    unstable_rethrow(e);
    return { error: e instanceof Error ? e.message : 'Could not create series.' };
  }

  redirect(`/tickets-command/series/${normalizeDocumentId(created._id)}`);
}

export async function updateSeriesAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const seriesId = text(formData, 'seriesId');
  const name = text(formData, 'name');
  const shortCode = text(formData, 'shortCode').toUpperCase();
  if (!seriesId || !name || !shortCode) return { error: 'Name and short code are required.' };

  try {
    await ticketsApiPatch<AdminSeries>(`/admin/series/${seriesId}`, { name, shortCode });
  } catch (e) {
    unstable_rethrow(e);
    return { error: e instanceof Error ? e.message : 'Could not update series.' };
  }

  revalidatePath(`/tickets-command/series/${seriesId}`);
  return undefined;
}

export async function setCurrentEditionAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const seriesId = text(formData, 'seriesId');
  const eventId = text(formData, 'eventId');
  if (!seriesId || !eventId) return { error: 'Missing series or event.' };

  try {
    await ticketsApiPut<AdminSeries>(`/admin/series/${seriesId}/current-edition`, { eventId });
  } catch (e) {
    unstable_rethrow(e);
    return { error: e instanceof Error ? e.message : 'Could not set the current edition.' };
  }

  revalidatePath(`/tickets-command/series/${seriesId}`);
  return undefined;
}

export async function createEditionAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const seriesId = text(formData, 'seriesId');
  const sourceEventId = text(formData, 'sourceEventId');
  const editionKey = text(formData, 'editionKey').toLowerCase();
  const slug = text(formData, 'slug').toLowerCase();
  const name = text(formData, 'name');
  if (!seriesId || !sourceEventId || !editionKey || !slug || !name) {
    return { error: 'All fields are required.' };
  }

  // The form's wall times are in the event's timezone, whatever zone this server runs in.
  const timezone = text(formData, 'timezone');
  const [startsAt, endsAt] = ['startsAt', 'endsAt'].map((key) => {
    const [date = '', time = ''] = text(formData, key).split('T');
    return zonedWallTimeToIso(date, time.slice(0, 5), timezone);
  });
  if (!startsAt || !endsAt) return { error: 'Enter a valid start and end.' };
  if (Date.parse(endsAt) <= Date.parse(startsAt)) return { error: 'End must be after start.' };

  let created: AdminEvent;
  try {
    created = await ticketsApiPost<AdminEvent>(`/admin/series/${seriesId}/editions`, {
      sourceEventId,
      editionKey,
      slug,
      name,
      startsAt,
      endsAt,
    });
  } catch (e) {
    unstable_rethrow(e);
    return { error: e instanceof Error ? e.message : 'Could not create the edition.' };
  }

  redirect(`/tickets-command/events/${normalizeDocumentId(created._id)}`);
}
