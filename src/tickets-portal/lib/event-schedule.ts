import { DEFAULT_TIMEZONE } from '@/tickets-portal/lib/timezones';
import { zonedInputToIso } from '@/tickets-portal/lib/zoned-time';

type EventDay = Record<string, unknown>;
type EventSchedule = { startsAt: string; endsAt: string; timezone: string; days?: EventDay[] };

function parseDays(raw: string): EventDay[] | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.every((day) => day && typeof day === 'object') ? parsed : null;
  } catch {
    return null;
  }
}

/** Reads the event forms' dates as wall time in the event's timezone, never this server's. */
export function parseEventSchedule(formData: FormData): EventSchedule | { error: string } {
  const text = (key: string) => String(formData.get(key) ?? '').trim();
  const timezone = text('timezone') || DEFAULT_TIMEZONE;

  const startsAt = zonedInputToIso(text('startsAt'), timezone);
  const endsAt = zonedInputToIso(text('endsAt'), timezone);
  if (!startsAt || !endsAt) return { error: 'Enter a valid start and end.' };
  if (Date.parse(endsAt) <= Date.parse(startsAt)) return { error: 'End must be after start.' };

  const daysRaw = text('daysJson');
  if (!daysRaw) return { startsAt, endsAt, timezone };
  const parsed = parseDays(daysRaw);
  if (!parsed) return { error: 'Days must be valid JSON array.' };

  const days: EventDay[] = [];
  for (const day of parsed) {
    const converted = { ...day };
    for (const key of ['startsAt', 'endsAt']) {
      if (!day[key]) continue;
      const iso = zonedInputToIso(String(day[key]), timezone);
      if (!iso) return { error: 'Enter valid start and end times for each day.' };
      converted[key] = iso;
    }
    days.push(converted);
  }
  return { startsAt, endsAt, timezone, days };
}
