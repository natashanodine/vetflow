import { useEffect, useState } from "react";
import {
  createMedicine,
  deleteMedicine,
  getMedicines,
  updateMedicine,
} from "../../api/clinic";
import { useCan } from "../../auth/hooks";
import {
  concentrationText,
  concentrationUnits,
  doseForWeight,
  doseText,
  doseUnits,
  medicineSpecies,
  routeLabels,
  speciesLabels,
  speciesText,
  type ConcentrationUnit,
  type DoseUnit,
  type Medicine,
  type MedicineInput,
  type MedicineRoute,
  type MedicineSpecies,
} from "../../lib/medicines";

const inputStyles =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-teal-500 focus:ring-2 focus:ring-teal-100";

/** The form keeps numbers as typed text until saving. */
interface DoseDraft {
  species: MedicineSpecies;
  speciesName: string;
  dose: string;
  doseMax: string;
  unit: DoseUnit;
  route: MedicineRoute | "";
  frequency: string;
  notes: string;
}

interface Draft {
  name: string;
  activeIngredient: string;
  presentation: string;
  concentration: string;
  concentrationUnit: ConcentrationUnit | "";
  notes: string;
  doses: DoseDraft[];
}

const newDose = (species: MedicineSpecies = "HORSE"): DoseDraft => ({
  species,
  speciesName: "",
  dose: "",
  doseMax: "",
  unit: "mg/kg",
  route: "",
  frequency: "",
  notes: "",
});

const emptyDraft = (): Draft => ({
  name: "",
  activeIngredient: "",
  presentation: "",
  concentration: "",
  concentrationUnit: "mg/ml",
  notes: "",
  doses: [newDose()],
});

function draftOf(medicine: Medicine): Draft {
  return {
    name: medicine.name,
    activeIngredient: medicine.activeIngredient ?? "",
    presentation: medicine.presentation ?? "",
    concentration: medicine.concentration?.toString() ?? "",
    concentrationUnit: medicine.concentrationUnit ?? "mg/ml",
    notes: medicine.notes ?? "",
    doses: medicine.doses.map((dose) => ({
      species: dose.species,
      speciesName: dose.speciesName ?? "",
      dose: dose.dose.toString(),
      doseMax: dose.doseMax?.toString() ?? "",
      unit: dose.unit,
      route: dose.route ?? "",
      frequency: dose.frequency ?? "",
      notes: dose.notes ?? "",
    })),
  };
}

/** Turns the form into what the API takes, or says what's missing. */
function toInput(draft: Draft): { input?: MedicineInput; problem?: string } {
  if (!draft.name.trim()) return { problem: "Enter the medicine’s name." };
  const doses: MedicineInput["doses"] = [];
  for (const [index, dose] of draft.doses.entries()) {
    const label = `Species ${index + 1}`;
    const low = Number(dose.dose);
    if (dose.dose.trim() === "" || !(low >= 0))
      return { problem: `${label}: enter the dose.` };
    const high = dose.doseMax.trim() === "" ? null : Number(dose.doseMax);
    if (high !== null && !(high >= low)) {
      return { problem: `${label}: the “to” dose must be at least ${low}.` };
    }
    if (dose.species === "OTHER" && !dose.speciesName.trim()) {
      return { problem: `${label}: say which species.` };
    }
    doses.push({
      species: dose.species,
      speciesName: dose.species === "OTHER" ? dose.speciesName.trim() : null,
      dose: low,
      doseMax: high,
      unit: dose.unit,
      route: dose.route || null,
      frequency: dose.frequency.trim() || null,
      notes: dose.notes.trim() || null,
    });
  }
  const concentration =
    draft.concentration.trim() === "" ? null : Number(draft.concentration);
  if (concentration !== null && !(concentration > 0)) {
    return { problem: "The concentration must be a number above 0." };
  }
  return {
    input: {
      name: draft.name.trim(),
      activeIngredient: draft.activeIngredient.trim() || null,
      presentation: draft.presentation.trim() || null,
      concentration,
      concentrationUnit:
        concentration !== null && draft.concentrationUnit
          ? draft.concentrationUnit
          : null,
      notes: draft.notes.trim() || null,
      doses,
    },
  };
}

function Field({
  label,
  children,
  className = "",
}: {
  label: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <label className={`block space-y-1.5 ${className}`}>
      <span className="text-sm font-semibold text-slate-700">{label}</span>
      {children}
    </label>
  );
}

function MedicineForm({
  initial,
  onCancel,
  onSaved,
}: {
  initial: Medicine | null;
  onCancel: () => void;
  onSaved: (medicine: Medicine) => void;
}) {
  const [draft, setDraft] = useState<Draft>(() =>
    initial ? draftOf(initial) : emptyDraft(),
  );
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) =>
    setDraft((d) => ({ ...d, [key]: value }));
  const setDose = (index: number, change: Partial<DoseDraft>) =>
    setDraft((d) => ({
      ...d,
      doses: d.doses.map((dose, i) =>
        i === index ? { ...dose, ...change } : dose,
      ),
    }));

  async function save(event: React.FormEvent) {
    event.preventDefault();
    const { input, problem } = toInput(draft);
    if (!input) {
      setError(problem ?? "Check the form.");
      return;
    }
    setIsSaving(true);
    setError(null);
    try {
      onSaved(
        initial
          ? await updateMedicine(initial.id, input)
          : await createMedicine(input),
      );
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : "Unable to save the medicine",
      );
      setIsSaving(false);
    }
  }

  const usedSpecies = new Set(draft.doses.map((dose) => dose.species));
  const nextSpecies =
    medicineSpecies.find((item) => !usedSpecies.has(item)) ?? "OTHER";

  return (
    <form
      onSubmit={(event) => void save(event)}
      aria-label={initial ? `Edit ${initial.name}` : "New medicine"}
      className="space-y-5 rounded-2xl border border-teal-200 bg-white p-6 shadow-sm"
    >
      <h2 className="text-lg font-bold text-slate-900">
        {initial ? `Edit ${initial.name}` : "New medicine"}
      </h2>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="Name" className="lg:col-span-2">
          <input
            aria-label="Name"
            value={draft.name}
            maxLength={120}
            placeholder="e.g. Banamine"
            onChange={(event) => set("name", event.target.value)}
            className={inputStyles}
          />
        </Field>
        <Field label="Active ingredient" className="lg:col-span-2">
          <input
            aria-label="Active ingredient"
            value={draft.activeIngredient}
            maxLength={120}
            placeholder="e.g. Flunixin meglumine"
            onChange={(event) => set("activeIngredient", event.target.value)}
            className={inputStyles}
          />
        </Field>
        <Field label="Presentation">
          <input
            aria-label="Presentation"
            value={draft.presentation}
            maxLength={120}
            placeholder="Injectable, paste, tablets…"
            onChange={(event) => set("presentation", event.target.value)}
            className={inputStyles}
          />
        </Field>
        <Field label="Concentration">
          <span className="flex gap-2">
            <input
              type="number"
              min={0}
              step="any"
              aria-label="Concentration"
              value={draft.concentration}
              placeholder="50"
              onChange={(event) => set("concentration", event.target.value)}
              className={inputStyles}
            />
            <select
              aria-label="Concentration unit"
              value={draft.concentrationUnit}
              onChange={(event) =>
                set(
                  "concentrationUnit",
                  event.target.value as ConcentrationUnit,
                )
              }
              className={`${inputStyles} w-32`}
            >
              {concentrationUnits.map((unit) => (
                <option key={unit} value={unit}>
                  {unit}
                </option>
              ))}
            </select>
          </span>
        </Field>
        <Field label="Notes" className="lg:col-span-2">
          <input
            aria-label="Notes"
            value={draft.notes}
            maxLength={2000}
            placeholder="Withdrawal time, storage, warnings…"
            onChange={(event) => set("notes", event.target.value)}
            className={inputStyles}
          />
        </Field>
      </div>

      <div className="space-y-3">
        <div>
          <h3 className="font-bold text-slate-900">Dose per species</h3>
          <p className="text-sm text-slate-500">
            Per kilogram of body weight. Add a “to” value for a range.
          </p>
        </div>
        {draft.doses.length === 0 && (
          <p className="text-sm text-slate-500">
            No species yet: add at least one to calculate doses.
          </p>
        )}
        {draft.doses.map((dose, index) => (
          <div
            key={index}
            className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4"
          >
            <div className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-[10rem_7rem_7rem_8rem_11rem_auto]">
              <Field label="Species">
                <select
                  aria-label={`Species ${index + 1}`}
                  value={dose.species}
                  onChange={(event) =>
                    setDose(index, {
                      species: event.target.value as MedicineSpecies,
                    })
                  }
                  className={inputStyles}
                >
                  {medicineSpecies.map((item) => (
                    <option key={item} value={item}>
                      {speciesLabels[item]}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Dose">
                <input
                  type="number"
                  min={0}
                  step="any"
                  aria-label={`Species ${index + 1} dose`}
                  value={dose.dose}
                  onChange={(event) =>
                    setDose(index, { dose: event.target.value })
                  }
                  className={inputStyles}
                />
              </Field>
              <Field label="To (optional)">
                <input
                  type="number"
                  min={0}
                  step="any"
                  aria-label={`Species ${index + 1} dose to`}
                  value={dose.doseMax}
                  onChange={(event) =>
                    setDose(index, { doseMax: event.target.value })
                  }
                  className={inputStyles}
                />
              </Field>
              <Field label="Unit">
                <select
                  aria-label={`Species ${index + 1} unit`}
                  value={dose.unit}
                  onChange={(event) =>
                    setDose(index, { unit: event.target.value as DoseUnit })
                  }
                  className={inputStyles}
                >
                  {doseUnits.map((unit) => (
                    <option key={unit} value={unit}>
                      {unit}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Route">
                <select
                  aria-label={`Species ${index + 1} route`}
                  value={dose.route}
                  onChange={(event) =>
                    setDose(index, {
                      route: event.target.value as MedicineRoute | "",
                    })
                  }
                  className={inputStyles}
                >
                  <option value="">—</option>
                  {Object.entries(routeLabels).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </Field>
              <button
                type="button"
                aria-label={`Remove species ${index + 1}`}
                onClick={() =>
                  setDraft((d) => ({
                    ...d,
                    doses: d.doses.filter((_, i) => i !== index),
                  }))
                }
                className="mb-1 rounded-lg px-2 py-1.5 text-slate-400 hover:bg-red-50 hover:text-red-700"
              >
                ✕
              </button>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {dose.species === "OTHER" && (
                <input
                  aria-label={`Species ${index + 1} name`}
                  value={dose.speciesName}
                  maxLength={60}
                  placeholder="Which species? (e.g. Donkey)"
                  onChange={(event) =>
                    setDose(index, { speciesName: event.target.value })
                  }
                  className={inputStyles}
                />
              )}
              <input
                aria-label={`Species ${index + 1} how often`}
                value={dose.frequency}
                maxLength={200}
                placeholder="How often (e.g. every 12 h for 5 days)"
                onChange={(event) =>
                  setDose(index, { frequency: event.target.value })
                }
                className={inputStyles}
              />
              <input
                aria-label={`Species ${index + 1} notes`}
                value={dose.notes}
                maxLength={1000}
                placeholder="Notes for this species"
                onChange={(event) =>
                  setDose(index, { notes: event.target.value })
                }
                className={inputStyles}
              />
            </div>
          </div>
        ))}
        <button
          type="button"
          onClick={() =>
            setDraft((d) => ({
              ...d,
              doses: [...d.doses, newDose(nextSpecies)],
            }))
          }
          className="text-sm font-semibold text-teal-700 hover:underline"
        >
          + Add species
        </button>
      </div>

      {error && (
        <p
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
        >
          {error}
        </p>
      )}
      <div className="flex justify-end gap-3">
        <button
          type="button"
          onClick={onCancel}
          className="rounded-lg border border-slate-300 px-4 py-2 font-semibold text-slate-700 hover:bg-slate-50"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={isSaving}
          className="rounded-lg bg-teal-600 px-4 py-2 font-semibold text-white hover:bg-teal-700 disabled:opacity-50"
        >
          {isSaving ? "Saving…" : "Save medicine"}
        </button>
      </div>
    </form>
  );
}

function MedicineCard({
  medicine,
  canEdit,
  onEdit,
  onDelete,
}: {
  medicine: Medicine;
  canEdit: boolean;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const [weight, setWeight] = useState("");
  const weightKg = Number(weight);
  const strength = concentrationText(medicine);
  const details = [
    medicine.activeIngredient,
    medicine.presentation,
    strength,
  ].filter(Boolean);

  return (
    <li className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-lg font-bold text-slate-900">{medicine.name}</h2>
          {details.length > 0 && (
            <p className="text-sm text-slate-600">{details.join(" · ")}</p>
          )}
          {medicine.notes && (
            <p className="mt-1 text-sm text-slate-500">{medicine.notes}</p>
          )}
        </div>
        <div className="flex items-center gap-3">
          <label className="flex items-center gap-2 text-sm text-slate-600">
            Weight
            <input
              type="number"
              min={0}
              step="any"
              aria-label={`Weight for ${medicine.name}`}
              value={weight}
              placeholder="kg"
              onChange={(event) => setWeight(event.target.value)}
              className="w-24 rounded-lg border border-slate-300 px-2 py-1.5 text-sm outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
            />
            kg
          </label>
          {canEdit && (
            <>
              <button
                type="button"
                onClick={onEdit}
                className="text-sm font-semibold text-teal-700 hover:underline"
              >
                Edit
              </button>
              <button
                type="button"
                onClick={onDelete}
                className="text-sm font-semibold text-red-700 hover:underline"
              >
                Delete
              </button>
            </>
          )}
        </div>
      </div>

      {medicine.doses.length === 0 ? (
        <p className="mt-3 text-sm text-slate-500">No doses yet.</p>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr className="border-b border-slate-200">
                <th className="py-2 pr-3">Species</th>
                <th className="py-2 pr-3">Dose</th>
                <th className="py-2 pr-3">Route</th>
                <th className="py-2 pr-3">How often</th>
                {weightKg > 0 && (
                  <th className="py-2 pr-3 text-teal-700">For {weight} kg</th>
                )}
                <th className="py-2">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {medicine.doses.map((dose, index) => {
                const forWeight = doseForWeight(dose, weightKg, medicine);
                return (
                  <tr key={index} className="align-top">
                    <td className="py-2 pr-3 font-semibold text-slate-800">
                      {speciesText(dose)}
                    </td>
                    <td className="py-2 pr-3 text-slate-800">
                      {doseText(dose)}
                    </td>
                    <td className="py-2 pr-3 text-slate-600">
                      {dose.route ? dose.route.replace("_", "-") : "—"}
                    </td>
                    <td className="py-2 pr-3 text-slate-600">
                      {dose.frequency ?? "—"}
                    </td>
                    {weightKg > 0 && (
                      <td className="py-2 pr-3 font-semibold text-teal-800">
                        {forWeight?.amount}
                        {forWeight?.volume && (
                          <span className="block text-teal-700">
                            = {forWeight.volume}
                          </span>
                        )}
                      </td>
                    )}
                    <td className="py-2 text-slate-600">{dose.notes ?? ""}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </li>
  );
}

export default function MedicinesPage() {
  const canEdit = useCan("editRecords");
  const [medicines, setMedicines] = useState<Medicine[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [speciesFilter, setSpeciesFilter] = useState<MedicineSpecies | "">("");
  /** null = closed, 'new' = adding, or the medicine being edited. */
  const [editing, setEditing] = useState<"new" | Medicine | null>(null);

  useEffect(() => {
    getMedicines()
      .then(setMedicines)
      .catch((loadError: unknown) =>
        setError(
          loadError instanceof Error
            ? loadError.message
            : "Unable to load medicines",
        ),
      );
  }, []);

  function saved(medicine: Medicine) {
    setMedicines((list) =>
      [
        ...(list ?? []).filter((item) => item.id !== medicine.id),
        medicine,
      ].sort((a, b) => a.name.localeCompare(b.name)),
    );
    setEditing(null);
  }

  async function remove(medicine: Medicine) {
    if (!window.confirm(`Delete ${medicine.name} from the medicines list?`))
      return;
    try {
      await deleteMedicine(medicine.id);
      setMedicines(
        (list) => list?.filter((item) => item.id !== medicine.id) ?? null,
      );
    } catch (deleteError) {
      setError(
        deleteError instanceof Error
          ? deleteError.message
          : "Unable to delete the medicine",
      );
    }
  }

  const query = search.trim().toLowerCase();
  const shown = (medicines ?? []).filter(
    (medicine) =>
      (!query ||
        medicine.name.toLowerCase().includes(query) ||
        (medicine.activeIngredient ?? "").toLowerCase().includes(query)) &&
      (!speciesFilter ||
        medicine.doses.some((dose) => dose.species === speciesFilter)),
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wide text-teal-700">
            Clinic
          </p>
          <h1 className="text-3xl font-bold text-slate-950">Medicines</h1>
          <p className="mt-1 text-slate-600">
            The clinic’s medicines with the dose for each species. Enter a
            weight to work out the dose.
          </p>
        </div>
        {canEdit && editing === null && (
          <button
            type="button"
            onClick={() => setEditing("new")}
            className="rounded-lg bg-teal-600 px-4 py-2 font-semibold text-white hover:bg-teal-700"
          >
            + Add medicine
          </button>
        )}
      </div>

      {editing !== null && (
        <MedicineForm
          key={editing === "new" ? "new" : editing.id}
          initial={editing === "new" ? null : editing}
          onCancel={() => setEditing(null)}
          onSaved={saved}
        />
      )}

      <div className="flex flex-wrap items-center gap-3">
        <div className="w-full max-w-sm">
          <input
            type="search"
            aria-label="Search medicines"
            value={search}
            placeholder="Search by name or active ingredient"
            onChange={(event) => setSearch(event.target.value)}
            className={inputStyles}
          />
        </div>
        <div className="w-44">
          <select
            aria-label="Filter by species"
            value={speciesFilter}
            onChange={(event) =>
              setSpeciesFilter(event.target.value as MedicineSpecies | "")
            }
            className={inputStyles}
          >
            <option value="">All species</option>
            {medicineSpecies.map((item) => (
              <option key={item} value={item}>
                {speciesLabels[item]}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error && (
        <p
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
        >
          {error}
        </p>
      )}

      {medicines === null && !error ? (
        <p className="text-slate-500">Loading medicines…</p>
      ) : shown.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-slate-500">
          {medicines && medicines.length > 0
            ? "No medicines match."
            : "No medicines yet."}
        </p>
      ) : (
        <ul className="space-y-4">
          {shown.map((medicine) => (
            <MedicineCard
              key={medicine.id}
              medicine={medicine}
              canEdit={canEdit}
              onEdit={() => setEditing(medicine)}
              onDelete={() => void remove(medicine)}
            />
          ))}
        </ul>
      )}
    </div>
  );
}
