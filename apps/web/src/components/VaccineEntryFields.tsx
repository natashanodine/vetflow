import { useCan } from '../auth/hooks'
import {
  describeVaccineInterval,
  intervalUnits,
  suggestedNextDue,
  type VaccineDraft,
} from '../lib/vaccines'
import type { VaccineType } from '../types/clinic'

/**
 * The fields for one vaccine given: choose it from the clinic's list, or
 * "Other…" with its name, whether it's repeated and how often, and whether
 * to add it to the list. The next dose is worked out but can be changed.
 */
export default function VaccineEntryFields({
  draft,
  vaccines,
  label,
  maxDate,
  disabled = false,
  onChange,
  onRemove,
}: {
  draft: VaccineDraft
  vaccines: VaccineType[]
  /** e.g. "Vaccine 1", for screen readers. */
  label: string
  /** Latest allowed "given on" date. */
  maxDate: string
  disabled?: boolean
  onChange: (draft: VaccineDraft) => void
  onRemove?: () => void
}) {
  const canEditList = useCan('editRecords')
  const chosen = vaccines.find((vaccine) => vaccine.id === draft.choice)

  /** Applies a change and keeps the next-due date in step unless it was edited. */
  function update(change: Partial<VaccineDraft>) {
    const next = { ...draft, ...change }
    if (!next.nextDueEdited) next.nextDueOn = suggestedNextDue(next, vaccines)
    onChange(next)
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3">
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Vaccine">
          <select
            aria-label={`${label}: vaccine`}
            value={draft.choice}
            onChange={(event) => update({ choice: event.target.value })}
            disabled={disabled}
            className={inputStyles}
          >
            <option value="">Choose a vaccine…</option>
            {vaccines.map((vaccine) => (
              <option key={vaccine.id} value={vaccine.id}>
                {vaccine.name}
              </option>
            ))}
            <option value="other">Other…</option>
          </select>
          {chosen && (
            <span className="block text-xs text-slate-500">{describeVaccineInterval(chosen)}</span>
          )}
        </Field>
        <Field label="Given on">
          <input
            type="date"
            aria-label={`${label}: given on`}
            max={maxDate}
            value={draft.givenOn}
            onChange={(event) => update({ givenOn: event.target.value })}
            disabled={disabled}
            className={inputStyles}
          />
        </Field>
        <Field label="Next dose due">
          <input
            type="date"
            aria-label={`${label}: next dose due`}
            min={draft.givenOn}
            value={draft.nextDueOn}
            onChange={(event) =>
              onChange({ ...draft, nextDueOn: event.target.value, nextDueEdited: true })
            }
            disabled={disabled}
            className={inputStyles}
          />
          <span className="block text-xs text-slate-500">
            {draft.nextDueOn ? 'Worked out from the vaccine; you can change it.' : 'Empty: no reminder.'}
          </span>
        </Field>
      </div>

      {draft.choice === 'other' && (
        <div className="mt-3 grid gap-3 rounded-lg bg-slate-50 p-3 sm:grid-cols-3">
          <Field label="Vaccine name">
            <input
              aria-label={`${label}: vaccine name`}
              required
              maxLength={120}
              value={draft.otherName}
              onChange={(event) => update({ otherName: event.target.value })}
              disabled={disabled}
              placeholder="e.g. Rabies"
              className={inputStyles}
            />
          </Field>
          <div className="space-y-1.5">
            <label className="flex items-center gap-2 pt-7 text-sm font-semibold text-slate-700">
              <input
                type="checkbox"
                aria-label={`${label}: needs re-applying`}
                checked={draft.otherRepeats}
                onChange={(event) => update({ otherRepeats: event.target.checked })}
                disabled={disabled}
                className="h-4 w-4 accent-teal-600"
              />
              Needs re-applying
            </label>
          </div>
          {draft.otherRepeats ? (
            <Field label="Every">
              <span className="flex gap-2">
                <input
                  type="number"
                  min={1}
                  max={999}
                  aria-label={`${label}: repeat every`}
                  value={draft.otherIntervalValue}
                  onChange={(event) => update({ otherIntervalValue: Number(event.target.value) })}
                  disabled={disabled}
                  className={`${inputStyles} w-20`}
                />
                <select
                  aria-label={`${label}: repeat unit`}
                  value={draft.otherIntervalUnit}
                  onChange={(event) =>
                    update({ otherIntervalUnit: event.target.value as VaccineDraft['otherIntervalUnit'] })
                  }
                  disabled={disabled}
                  className={inputStyles}
                >
                  {intervalUnits.map((unit) => (
                    <option key={unit.value} value={unit.value}>
                      {draft.otherIntervalValue === 1 ? unit.one : unit.many}
                    </option>
                  ))}
                </select>
              </span>
            </Field>
          ) : (
            <span />
          )}
          {canEditList && (
            <label className="flex items-center gap-3 text-sm text-slate-700 sm:col-span-3">
              <button
                type="button"
                role="switch"
                aria-checked={draft.saveToList}
                aria-label={`${label}: save to the vaccine list`}
                onClick={() => onChange({ ...draft, saveToList: !draft.saveToList })}
                disabled={disabled}
                className={`relative inline-flex h-6 w-11 shrink-0 rounded-full transition ${
                  draft.saveToList ? 'bg-teal-600' : 'bg-slate-300'
                }`}
              >
                <span
                  className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${
                    draft.saveToList ? 'left-[1.375rem]' : 'left-0.5'
                  }`}
                />
              </button>
              <span>
                Save to the vaccine list (Treatment plans), so it can be chosen next time
              </span>
            </label>
          )}
        </div>
      )}

      <div className="mt-3 flex flex-wrap items-end gap-3">
        <div className="min-w-0 flex-1">
          <Field label="Notes (optional)">
            <input
              aria-label={`${label}: notes`}
              maxLength={2000}
              value={draft.notes}
              onChange={(event) => onChange({ ...draft, notes: event.target.value })}
              disabled={disabled}
              placeholder="e.g. batch number, site"
              className={inputStyles}
            />
          </Field>
        </div>
        {onRemove && (
          <button
            type="button"
            onClick={onRemove}
            disabled={disabled}
            className="rounded-lg px-3 py-2 text-sm font-semibold text-slate-500 hover:bg-red-50 hover:text-red-700"
          >
            Remove
          </button>
        )}
      </div>
    </div>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1.5 text-left">
      <span className="text-sm font-semibold text-slate-700">{label}</span>
      {children}
    </label>
  )
}

const inputStyles =
  'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-teal-500 focus:ring-2 focus:ring-teal-100 disabled:bg-slate-100'
