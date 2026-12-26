'use server';

import { redirect, unstable_rethrow } from 'next/navigation';
import { ticketsApiDelete, ticketsApiPost } from '@/tickets-portal/lib/tickets-api.server';
import { eventConsoleHref } from '@/tickets-portal/lib/event-console';
import type { AdminRegistration } from '@/tickets-portal/types/admin-registrations';

/** Main events live in the console; side events in the console of their parent, or on their own pages. */
function eventPath(formData: FormData, eventId: string): string {
  if (formData.get('eventKind') !== 'side') return eventConsoleHref(eventId);
  const consolePath = String(formData.get('consoleEventPath') ?? '');
  const allowed = /^[a-f0-9]{24}$/i.test(eventId)
    && new RegExp(`^/tickets-command/events-v2/[a-f0-9]{24}/side-events/${eventId}$`, 'i').test(consolePath);
  return allowed ? consolePath : `/tickets-command/side-events/${encodeURIComponent(eventId)}`;
}

export type RegistrationActionState = { error?: string } | undefined;

export async function confirmRegistrationAction(
  _prev: RegistrationActionState,
  formData: FormData,
): Promise<RegistrationActionState> {
  const eventId = String(formData.get('eventId') ?? '').trim();
  const registrationId = String(formData.get('registrationId') ?? '').trim();
  if (!eventId || !registrationId) {
    return { error: 'Missing event or registration.' };
  }

  try {
    await ticketsApiPost<AdminRegistration, Record<string, never>>(
      `/admin/events/${eventId}/registrations/${registrationId}/confirm`,
      {},
    );
  } catch (e) {
    unstable_rethrow(e);
    return { error: e instanceof Error ? e.message : 'Could not confirm registration.' };
  }

  redirect(`${eventPath(formData, eventId)}/registrations/${encodeURIComponent(registrationId)}`);
}

export async function cancelRegistrationAction(
  _prev: RegistrationActionState,
  formData: FormData,
): Promise<RegistrationActionState> {
  const eventId = String(formData.get('eventId') ?? '').trim();
  const registrationId = String(formData.get('registrationId') ?? '').trim();
  if (!eventId || !registrationId) {
    return { error: 'Missing event or registration.' };
  }

  try {
    await ticketsApiDelete(`/admin/events/${eventId}/registrations/${registrationId}`);
  } catch (e) {
    unstable_rethrow(e);
    return { error: e instanceof Error ? e.message : 'Could not cancel registration.' };
  }

  const path = eventPath(formData, eventId);
  redirect(path.includes('/events-v2/') ? (formData.get('eventKind') === 'side' ? `${path}?view=registrations` : `${path}/registrations`) : `${path}?tab=registrations`);
}

export async function sendPaymentReminderAction(
  _prev: RegistrationActionState,
  formData: FormData,
): Promise<RegistrationActionState> {
  const eventId = String(formData.get('eventId') ?? '').trim();
  const registrationId = String(formData.get('registrationId') ?? '').trim();
  if (!eventId || !registrationId) return { error: 'Missing event or registration.' };
  try {
    await ticketsApiPost(`/admin/events/${eventId}/registrations/${registrationId}/payment-reminder`, {});
  } catch (e) {
    unstable_rethrow(e);
    return { error: e instanceof Error ? e.message : 'Could not send payment reminder.' };
  }
  redirect(`${eventPath(formData, eventId)}/registrations/${encodeURIComponent(registrationId)}`);
}
