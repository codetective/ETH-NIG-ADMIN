import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseEventSchedule } from './event-schedule';
import { isoToZonedInput } from './zoned-time';

function form(fields: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
}

function parse(fields: Record<string, string>) {
  const schedule = parseEventSchedule(form(fields));
  if ('error' in schedule) throw new Error(schedule.error);
  return schedule;
}

const LAGOS = { startsAt: '2027-12-15T09:00', endsAt: '2027-12-16T18:00', timezone: 'Africa/Lagos' };

test('times are read in the event timezone whatever zone the server runs in', () => {
  const original = process.env.TZ;
  try {
    for (const zone of ['UTC', 'America/New_York', 'Africa/Lagos']) {
      process.env.TZ = zone;
      const { startsAt, endsAt } = parse(LAGOS);
      assert.equal(new Date(startsAt).toISOString(), '2027-12-15T08:00:00.000Z');
      assert.equal(new Date(endsAt).toISOString(), '2027-12-16T17:00:00.000Z');
    }
  } finally {
    if (original === undefined) delete process.env.TZ;
    else process.env.TZ = original;
  }
});

test('saving an unchanged form does not move any time', () => {
  const stored = { start: '2027-07-01T08:00:00.000Z', end: '2027-07-02T17:30:00.000Z' };
  for (const timezone of ['Africa/Lagos', 'Europe/London', 'Asia/Kolkata']) {
    const startsAt = isoToZonedInput(stored.start, timezone);
    const endsAt = isoToZonedInput(stored.end, timezone);
    const saved = parse({
      startsAt,
      endsAt,
      timezone,
      daysJson: JSON.stringify([{ key: 'day-1', date: '2027-07-01', label: 'Day 1', startsAt, endsAt }]),
    });
    assert.equal(new Date(saved.startsAt).toISOString(), stored.start);
    assert.equal(new Date(String(saved.days?.[0].startsAt)).toISOString(), stored.start);
    assert.equal(new Date(String(saved.days?.[0].endsAt)).toISOString(), stored.end);
    assert.equal(saved.days?.[0].date, '2027-07-01');
  }
});

test('refuses missing, reversed and malformed input', () => {
  assert.throws(() => parse({ ...LAGOS, startsAt: '' }), /valid start and end/);
  assert.throws(() => parse({ ...LAGOS, endsAt: '2027-12-14T09:00' }), /after start/);
  assert.throws(() => parse({ ...LAGOS, daysJson: '{' }), /JSON array/);
  assert.throws(() => parse({ ...LAGOS, daysJson: '[{"startsAt":"soon"}]' }), /each day/);
});
