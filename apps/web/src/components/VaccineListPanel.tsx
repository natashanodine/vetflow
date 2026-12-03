import { useEffect, useState } from 'react'
import {
  createVaccineType,
  deleteVaccineType,
  getVaccineTypes,
  updateVaccineType,
} from '../api/clinic'
import { useCan } from '../auth/hooks'
import { describeVaccineInterval, intervalUnits } from '../lib/vaccines'
import type { VaccineIntervalUnit, VaccineType } from '../types/clinic'

interface Draft {
  name: string
  repeats: boolean
  intervalValue: number
  intervalUnit: VaccineIntervalUnit
}

const emptyDraft: Draft = { name: '', repeats: true, intervalValue: 1, intervalUnit: 'YEARS' }

/** The vaccines the clinic uses: chosen from a list when recording a dose. */
export default function VaccineListPanel() {
  const canEdit = useCan('editRecords')
  const [vaccines, setVaccines] = useState<VaccineType[] | null>(null)
  /** null = not editing; 'new' = adding; otherwise the vaccine's id. */
  const [editing, setEditing] = useState<string | null>(null)
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let isActive = true
    getVaccineTypes()
      .then((list) => {
        if (isActive) setVaccines(list)
      })
      .catch((loadError: unknown) => {
        if (!isActive) return
        setVaccines([])
        setError(loadError instanceof Error ? loadError.message : 'Unable to load vaccines')
      })
    return () => {
      isActive = false
    }
  }, [])

  function saved(vaccine: VaccineType) {
    setVaccines((list) =>
      [...(list ?? []).filter((item) => item.id !== vaccine.id), vaccine].sort((a, b) =>
        a.name.localeCompare(b.name),
      ),
    )
    setEditing(null)
  }

  async function remove(vaccineId: string) {
    setError(null)
    try {
      await deleteVaccineType(vaccineId)
      setVaccines((list) => (list ?? []).filter((item) => item.id !== vaccineId))
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : 'Unable to delete the vaccine')
    } finally {
      setConfirmDeleteId(null)
    }
  }

  const editingVaccine = vaccines?.find((item) => item.id === editing)

  return (
    <section
      aria-labelledby="vaccine-list-title"
      className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="vaccine-list-title" className="text-xl font-bold text-slate-900">
            Vaccines
          </h2>
          <p className="text-sm text-slate-500">
            Chosen from a list when a vaccine is given. Repeating vaccines set the next-dose
            reminder automatically.
          </p>
        </div>
        {canEdit && editing === null && (
          <button
            type="button"
            onClick={() => setEditing('new')}
            className="rounded-lg bg-teal-600 px-4 py-2 font-semibold text-white hover:bg-teal-700"
          >
            New vaccine
          </button>
        )}
      </div>

      {error && (
        <p role="alert" className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}

      {editing !== null && (
        <VaccineForm
          key={editing}
          initial={
            editingVaccine
              ? {
                  name: editingVaccine.name,
                  repeats: editingVaccine.repeats,
                  intervalValue: editingVaccine.intervalValue ?? 1,
                  intervalUnit: editingVaccine.intervalUnit ?? 'YEARS',
                }
              : emptyDraft
          }
          isNew={editing === 'new'}
          onCancel={() => setEditing(null)}
          onSave={async (draft) => {
            const input = {
              name: draft.name.trim(),
              repeats: draft.repeats,
              intervalValue: draft.repeats ? draft.intervalValue : null,
              intervalUnit: draft.repeats ? draft.intervalUnit : null,
            }
            saved(
              editingVaccine
                ? await updateVaccineType(editingVaccine.id, input)
                : await createVaccineType(input),
            )
          }}
        />
      )}

      {vaccines === null ? (
        <p className="mt-4 text-sm text-slate-500">Loading vaccines…</p>
      ) : vaccines.length === 0 ? (
        <p className="mt-4 rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">
          No vaccines yet.
          {canEdit ? ' Add one with “New vaccine”.' : ' An admin or vet can add them.'}
        </p>
      ) : (
        <ul className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {vaccines.map((vaccine) => (
            <li
              key={vaccine.id}
              className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 p-4"
            >
              <div>
                <p className="font-semibold text-slate-900">{vaccine.name}</p>
                <p className="text-sm text-teal-700">{describeVaccineInterval(vaccine)}</p>
              </div>
              {canEdit && (
                <div className="flex shrink-0 gap-1 text-sm">
                  {confirmDeleteId === vaccine.id ? (
                    <>
                      <button
                        type="button"
                        onClick={() => void remove(vaccine.id)}
                        className="rounded-lg bg-red-600 px-2.5 py-1 font-semibold text-white hover:bg-red-700"
                      >
                        Delete
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="rounded-lg border border-slate-200 px-2.5 py-1 font-semibold text-slate-600"
                      >
                        Keep
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        aria-label={`Edit ${vaccine.name}`}
                        onClick={() => setEditing(vaccine.id)}
                        className="rounded-lg border border-slate-200 px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${vaccine.name}`}
                        onClick={() => setConfirmDeleteId(vaccine.id)}
                        className="rounded-lg border border-slate-200 px-2.5 py-1 font-semibold text-slate-500 hover:border-red-200 hover:text-red-700"
                      >
                        Delete
                      </button>
                    </>
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {confirmDeleteId && (
        <p className="mt-3 text-xs text-slate-500">
          Vaccines already given to patients keep their dates and reminders.
        </p>
      )}
    </section>
  )
}

function VaccineForm({
  initial,
  isNew,
  onCancel,
  onSave,
}: {
  initial: Draft
  isNew: boolean
  onCancel: () => void
  onSave: (draft: Draft) => Promise<void>
}) {
  const [draft, setDraft] = useState(initial)
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(formEvent: React.FormEvent<HTMLFormElement>) {
    formEvent.preventDefault()
    if (draft.repeats && !(draft.intervalValue >= 1)) {
      setError('Say how often it has to be repeated.')
      return
    }
    setIsSaving(true)
    setError(null)
    try {
      await onSave(draft)
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Unable to save the vaccine')
      setIsSaving(false)
    }
  }

  return (
    <form
      onSubmit={(formEvent) => void handleSubmit(formEvent)}
      className="mt-4 rounded-xl border border-teal-200 bg-teal-50/30 p-4"
    >
      <p className="font-semibold text-slate-900">{isNew ? 'New vaccine' : 'Edit vaccine'}</p>
      {error && (
        <p role="alert" className="mt-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}
      <div className="mt-3 grid items-end gap-3 sm:grid-cols-3">
        <label className="block space-y-1.5">
          <span className="text-sm font-semibold text-slate-700">Name</span>
          <input
            name="vaccineName"
            required
            maxLength={120}
            value={draft.name}
            onChange={(event) => setDraft({ ...draft, name: event.target.value })}
            disabled={isSaving}
            placeholder="e.g. Influenza"
            className={inputStyles}
          />
        </label>
        <label className="flex items-center gap-2 pb-2.5 text-sm font-semibold text-slate-700">
          <input
            type="checkbox"
            checked={draft.repeats}
            onChange={(event) => setDraft({ ...draft, repeats: event.target.checked })}
            disabled={isSaving}
            className="h-4 w-4 accent-teal-600"
          />
          Needs re-applying
        </label>
        {draft.repeats && (
          <label className="block space-y-1.5">
            <span className="text-sm font-semibold text-slate-700">How often</span>
            <span className="flex gap-2">
              <input
                type="number"
                min={1}
                max={999}
                aria-label="Repeat every"
                value={draft.intervalValue}
                onChange={(event) => setDraft({ ...draft, intervalValue: Number(event.target.value) })}
                disabled={isSaving}
                className={`${inputStyles} w-20`}
              />
              <select
                aria-label="Repeat unit"
                value={draft.intervalUnit}
                onChange={(event) =>
                  setDraft({ ...draft, intervalUnit: event.target.value as VaccineIntervalUnit })
                }
                disabled={isSaving}
                className={inputStyles}
              >
                {intervalUnits.map((unit) => (
                  <option key={unit.value} value={unit.value}>
                    {draft.intervalValue === 1 ? unit.one : unit.many}
                  </option>
                ))}
              </select>
            </span>
          </label>
        )}
      </div>
      <div className="mt-4 flex justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          disabled={isSaving}
          className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={isSaving}
          className="rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
        >
          {isSaving ? 'Saving…' : 'Save vaccine'}
        </button>
      </div>
    </form>
  )
}

const inputStyles =
  'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-teal-500 focus:ring-2 focus:ring-teal-100 disabled:bg-slate-100'
