'use client';

import { useActionState, useId, useState } from 'react';
import {
  createEditionAction,
  createSeriesAction,
  setCurrentEditionAction,
  updateSeriesAction,
} from '@/tickets-portal/actions/series';
import type { ActionState } from '@/tickets-portal/actions/events';
import type { EditionOption } from '@/tickets-portal/data/series-read';
import type { AdminSeries } from '@/tickets-portal/types/admin-series';
import { slugifyFromTitle } from '@/tickets-portal/lib/slugify';
import {
  formFieldClass,
  formHintClass,
  formLabelClass,
  primaryButtonClass,
} from '@/tickets-portal/components/ui/FormModal';

const cardClass = 'grid gap-4 rounded-lg border border-stone-200 bg-white p-4 sm:grid-cols-2';
const submitClass = `${primaryButtonClass} justify-self-start disabled:opacity-50 sm:col-span-2`;
const KEY_PATTERN = '[a-z0-9]+(-[a-z0-9]+)*';
const SHORT_CODE_PATTERN = '[A-Z0-9]{2,8}';

/** Keeps typed values when an action returns an error (React resets forms after actions). */
const keepValues = (e: React.FormEvent) => e.preventDefault();

function FormError({ state }: { state: ActionState }) {
  return state?.error ? (
    <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2.5 text-[14px] text-red-800 sm:col-span-2">
      {state.error}
    </div>
  ) : null;
}

function Field({
  label,
  hint,
  ...input
}: { label: string; hint?: string; name: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  // Two forms on the series page share field names, so ids cannot come from the name.
  const id = useId();
  return (
    <div>
      <label className={formLabelClass} htmlFor={id}>
        {label}
      </label>
      <input id={id} required autoComplete="off" className={formFieldClass} {...input} />
      {hint ? <p className={formHintClass}>{hint}</p> : null}
    </div>
  );
}

function ShortCodeField({ defaultValue }: { defaultValue?: string }) {
  return (
    <Field
      label="Short code"
      name="shortCode"
      defaultValue={defaultValue}
      pattern={SHORT_CODE_PATTERN}
      maxLength={8}
      onInput={(e) => (e.currentTarget.value = e.currentTarget.value.toUpperCase())}
      hint="2–8 capital letters or digits. Prefixes hackathon and pitch application ids, e.g. LBW."
    />
  );
}

export function CreateSeriesForm() {
  const [state, formAction, pending] = useActionState(createSeriesAction, undefined as ActionState);
  return (
    <form action={formAction} onReset={keepValues} className={cardClass}>
      <FormError state={state} />
      <Field label="Name" name="name" placeholder="Lagos Blockchain Week" />
      <Field
        label="Slug"
        name="slug"
        placeholder="lagos-blockchain-week"
        pattern={KEY_PATTERN}
        onInput={(e) => (e.currentTarget.value = e.currentTarget.value.toLowerCase())}
        hint="Permanent. Cannot be changed later."
      />
      <ShortCodeField />
      <button type="submit" disabled={pending} className={submitClass}>
        {pending ? 'Creating…' : 'Create series'}
      </button>
    </form>
  );
}

export function EditSeriesForm({ series }: { series: AdminSeries }) {
  const [state, formAction, pending] = useActionState(updateSeriesAction, undefined as ActionState);
  return (
    <form action={formAction} onReset={keepValues} className={cardClass}>
      <FormError state={state} />
      <input type="hidden" name="seriesId" value={series._id} />
      <Field label="Name" name="name" defaultValue={series.name} />
      <ShortCodeField defaultValue={series.shortCode} />
      <button type="submit" disabled={pending} className={submitClass}>
        {pending ? 'Saving…' : 'Save changes'}
      </button>
    </form>
  );
}

export function MakeCurrentButton({ seriesId, eventId }: { seriesId: string; eventId: string }) {
  const [state, formAction, pending] = useActionState(setCurrentEditionAction, undefined as ActionState);
  return (
    <form action={formAction}>
      <input type="hidden" name="seriesId" value={seriesId} />
      <input type="hidden" name="eventId" value={eventId} />
      <button
        type="submit"
        disabled={pending}
        className="rounded-md border border-stone-200 px-3 py-1.5 text-[13px] font-medium text-stone-700 hover:bg-stone-50 disabled:opacity-50"
      >
        {pending ? 'Saving…' : 'Make current'}
      </button>
      {state?.error ? <p className="mt-1 text-[12px] text-red-700">{state.error}</p> : null}
    </form>
  );
}

/** `editions` is latest first, so the first option is the default source. */
export function NextEditionForm({ seriesId, editions }: { seriesId: string; editions: EditionOption[] }) {
  const [state, formAction, pending] = useActionState(createEditionAction, undefined as ActionState);
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [sourceId, setSourceId] = useState(editions[0].id);
  const timezone = (editions.find((ev) => ev.id === sourceId) ?? editions[0]).timezone;
  return (
    <form action={formAction} onReset={keepValues} className={cardClass}>
      <FormError state={state} />
      <p className={`${formHintClass} sm:col-span-2`}>
        Copies ticket tiers (sold counts at zero), registration form fields and program admission rules. Does not copy
        registrations, payments, promo codes, speakers, sponsors, schedule or event days.
      </p>
      <input type="hidden" name="seriesId" value={seriesId} />
      <input type="hidden" name="timezone" value={timezone} />
      <div>
        <label className={formLabelClass} htmlFor="sourceEventId">
          Copy from
        </label>
        <select
          id="sourceEventId"
          name="sourceEventId"
          required
          value={sourceId}
          onChange={(e) => setSourceId(e.target.value)}
          className={formFieldClass}
        >
          {editions.map((ev) => (
            <option key={ev.id} value={ev.id}>
              {ev.name}
            </option>
          ))}
        </select>
      </div>
      <Field label="Edition key" name="editionKey" placeholder="2027" pattern={KEY_PATTERN} maxLength={40} />
      <Field label="Name" name="name" value={name} onChange={(e) => setName(e.target.value)} />
      <div>
        <Field
          label="URL slug"
          name="slug"
          value={slug}
          onChange={(e) => setSlug(e.target.value.trim().toLowerCase())}
        />
        <button
          type="button"
          onClick={() => setSlug(slugifyFromTitle(name))}
          disabled={!name.trim()}
          className="mt-1 text-[12px] text-stone-600 underline disabled:opacity-40"
        >
          Generate from name
        </button>
      </div>
      <Field label="Starts" name="startsAt" type="datetime-local" hint={`Time in ${timezone}`} />
      <Field label="Ends" name="endsAt" type="datetime-local" hint={`Time in ${timezone}`} />
      <button type="submit" disabled={pending} className={submitClass}>
        {pending ? 'Creating…' : 'Create edition'}
      </button>
    </form>
  );
}
