'use server';

import { revalidatePath } from 'next/cache';
import { redirect, unstable_rethrow } from 'next/navigation';
import {
  ticketsApiDelete,
  ticketsApiGet,
  ticketsApiPatch,
  ticketsApiPost,
} from '@/tickets-portal/lib/tickets-api.server';
import type { AdminEvent, EventStatus, Paginated } from '@/tickets-portal/types/admin-events';
import { parseEventSchedule } from '@/tickets-portal/lib/event-schedule';
import { EVENT_CONSOLE, eventConsoleHref } from '@/tickets-portal/lib/event-console';
import { normalizeDocumentId } from '@/tickets-portal/lib/mongo-json';

export type ActionState = { error?: string } | undefined;

export async function createEventAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const slug = String(formData.get('slug') ?? '').trim().toLowerCase();
  const name = String(formData.get('name') ?? '').trim();
  const originsRaw = String(formData.get('allowedOrigins') ?? '').trim();

  const seriesId = String(formData.get('seriesId') ?? '').trim();
  const editionKey = String(formData.get('editionKey') ?? '').trim().toLowerCase();

  if (!slug || !name) {
    return { error: 'Slug and name are required.' };
  }
  if (Boolean(seriesId) !== Boolean(editionKey)) {
    return { error: 'Choose a series and enter its edition key, or neither.' };
  }

  const schedule = parseEventSchedule(formData);
  if ('error' in schedule) return schedule;
  const { startsAt, endsAt, timezone, days } = schedule;

  const allowedOrigins = originsRaw
    ? originsRaw
        .split(/[\n,]+/)
        .map((s) => s.trim())
        .filter(Boolean)
    : undefined;

  let created: AdminEvent;
  try {
    created = await ticketsApiPost<AdminEvent, Record<string, unknown>>('/admin/events', {
      slug,
      name,
      startsAt,
      endsAt,
      ...(days ? { days } : {}),
      ...(seriesId ? { seriesId, editionKey } : {}),
      timezone,
      ...(allowedOrigins?.length ? { allowedOrigins } : {}),
    });
  } catch (e) {
    unstable_rethrow(e);
    return { error: e instanceof Error ? e.message : 'Could not create event.' };
  }

  redirect(eventConsoleHref(normalizeDocumentId(created._id)));
}

export async function updateEventAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const eventId = String(formData.get('eventId') ?? '').trim();
  const name = String(formData.get('name') ?? '').trim();
  const originsRaw = String(formData.get('allowedOrigins') ?? '').trim();

  if (!eventId || !name) {
    return { error: 'Name is required.' };
  }

  const schedule = parseEventSchedule(formData);
  if ('error' in schedule) return schedule;
  const { startsAt, endsAt, timezone, days } = schedule;
  // Clearing configured days changes registration/check-in behaviour, so it is
  // an explicit opt-in (checkbox), not an inferred consequence of a blank field.
  const clearDays = formData.get('clearDays') === 'on';

  const allowedOrigins = originsRaw
    ? originsRaw
        .split(/[\n,]+/)
        .map((s) => s.trim())
        .filter(Boolean)
    : [];

  try {
    await ticketsApiPatch<AdminEvent, Record<string, unknown>>(`/admin/events/${eventId}`, {
      name,
      startsAt,
      endsAt,
      ...(clearDays ? { days: [] } : days ? { days } : {}),
      timezone,
      allowedOrigins,
      ...(formData.has('websiteUrl') ? {websiteUrl:String(formData.get('websiteUrl')??'').trim()} : {}),
      ...(formData.has('whatsappUrl') ? {whatsappUrl:String(formData.get('whatsappUrl')??'').trim()} : {}),
      ...(formData.has('telegramUrl') ? {telegramUrl:String(formData.get('telegramUrl')??'').trim()} : {}),
    });
  } catch (e) {
    unstable_rethrow(e);
    return { error: e instanceof Error ? e.message : 'Could not update event.' };
  }

  // Refreshes the settings page and the console header around it. No redirect: going back to
  // the same page after revalidating leaves the form stuck on "saving" in production builds.
  revalidatePath(eventConsoleHref(eventId), 'layout');
  return undefined;
}

export async function setEventStatusAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const eventId = String(formData.get('eventId') ?? '').trim();
  const status = String(formData.get('status') ?? '').trim() as EventStatus;
  if (!eventId || !status) {
    return { error: 'Missing event or status.' };
  }
  if (!['draft', 'published', 'archived'].includes(status)) {
    return { error: 'Invalid status.' };
  }

  try {
    await ticketsApiPatch<AdminEvent, { status: EventStatus }>(`/admin/events/${eventId}/status`, {
      status,
    });
  } catch (e) {
    unstable_rethrow(e);
    return { error: e instanceof Error ? e.message : 'Could not update status.' };
  }

  // Refreshes the settings page and the console header around it. No redirect: going back to
  // the same page after revalidating leaves the form stuck on "saving" in production builds.
  revalidatePath(eventConsoleHref(eventId), 'layout');
  return undefined;
}

export async function deleteEventAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const eventId = String(formData.get('eventId') ?? '').trim();
  if (!eventId) {
    return { error: 'Missing event.' };
  }

  try {
    await ticketsApiDelete(`/admin/events/${eventId}`);
  } catch (e) {
    unstable_rethrow(e);
    return { error: e instanceof Error ? e.message : 'Could not delete event.' };
  }

  redirect(EVENT_CONSOLE);
}

export type EventOption = { id: string; name: string };

/** Server-side event search for pickers (name or slug, max 20 results). */
export async function searchEventsAction(
  search: string,
): Promise<{ options: EventOption[]; total: number } | { error: string }> {
  const q = new URLSearchParams({ page: '1', limit: '20' });
  const term = search.trim().slice(0, 100);
  if (term) q.set('search', term);
  try {
    const res = await ticketsApiGet<Paginated<AdminEvent>>(`/admin/events?${q.toString()}`);
    return {
      options: res.data.map((e) => ({ id: normalizeDocumentId(e._id), name: e.name })),
      total: res.total,
    };
  } catch (e) {
    unstable_rethrow(e);
    return { error: e instanceof Error ? e.message : 'Could not search events.' };
  }
}
