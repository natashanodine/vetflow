import { useEffect, useState } from "react";
import { createProforma, getOwners } from "../api/clinic";
import { todayKey } from "../lib/clinicCalendar";
import {
  formatMoney,
  proformaTotals,
  type Proforma,
  type ServiceItem,
} from "../lib/billing";
import type { Owner } from "../types/clinic";

const inputStyles =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-teal-500 focus:ring-2 focus:ring-teal-100";

interface LineDraft {
  serviceId: string | null;
  name: string;
  description: string;
  quantity: string;
  unitPrice: string;
}

const lineFrom = (service: ServiceItem): LineDraft => ({
  serviceId: service.id,
  name: service.name,
  description: service.description ?? "",
  quantity: "1",
  unitPrice: service.price.toFixed(2),
});

/** Pick services, set quantities, see the sum; then save it (and make the PDF). */
export default function ProformaBuilder({
  services,
  onCancel,
  onCreated,
}: {
  services: ServiceItem[];
  onCancel: () => void;
  onCreated: (proforma: Proforma, createPdf: boolean) => void;
}) {
  const [owners, setOwners] = useState<Owner[]>([]);
  const [ownerId, setOwnerId] = useState("");
  const [clientName, setClientName] = useState("");
  const [patientId, setPatientId] = useState("");
  const [issuedOn, setIssuedOn] = useState(todayKey());
  const [lines, setLines] = useState<LineDraft[]>([]);
  const [discount, setDiscount] = useState("0");
  const [tax, setTax] = useState("0");
  const [notes, setNotes] = useState("");
  const [createPdf, setCreatePdf] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    getOwners()
      .then((loaded) =>
        setOwners(
          [...loaded].sort((a, b) =>
            `${a.lastName} ${a.firstName}`.localeCompare(
              `${b.lastName} ${b.firstName}`,
            ),
          ),
        ),
      )
      .catch(() => setOwners([]));
  }, []);

  const owner = owners.find((item) => item.id === ownerId) ?? null;
  const totals = proformaTotals(
    lines.map((line) => ({
      quantity: Number(line.quantity),
      unitPrice: Number(line.unitPrice),
    })),
    Number(discount) || 0,
    Number(tax) || 0,
  );
  const setLine = (index: number, change: Partial<LineDraft>) =>
    setLines((list) =>
      list.map((line, i) => (i === index ? { ...line, ...change } : line)),
    );

  function addService(serviceId: string) {
    const service = services.find((item) => item.id === serviceId);
    if (!service) return;
    // Picking a service already on the list adds one more of it.
    const existing = lines.findIndex((line) => line.serviceId === service.id);
    if (existing >= 0) {
      setLine(existing, {
        quantity: String((Number(lines[existing]!.quantity) || 0) + 1),
      });
    } else {
      setLines((list) => [...list, lineFrom(service)]);
    }
  }

  async function save() {
    const name = owner
      ? `${owner.firstName} ${owner.lastName}`
      : clientName.trim();
    if (!name)
      return setError("Choose the owner or type who the proforma is for.");
    if (lines.length === 0) return setError("Add at least one service.");
    for (const [index, line] of lines.entries()) {
      if (!line.name.trim())
        return setError(`Line ${index + 1}: enter a name.`);
      if (!(Number(line.quantity) > 0))
        return setError(`Line ${index + 1}: the quantity must be above 0.`);
      if (line.unitPrice.trim() === "" || !(Number(line.unitPrice) >= 0)) {
        return setError(`Line ${index + 1}: enter the price.`);
      }
    }
    const discountPercent = Number(discount) || 0;
    const taxPercent = Number(tax) || 0;
    if (
      discountPercent < 0 ||
      discountPercent > 100 ||
      taxPercent < 0 ||
      taxPercent > 100
    ) {
      return setError("Discount and tax must be between 0 and 100 %.");
    }
    const patient =
      owner?.patients.find((item) => item.id === patientId) ?? null;
    setIsSaving(true);
    setError(null);
    try {
      const proforma = await createProforma({
        issuedOn,
        clientName: name,
        ownerId: owner?.id ?? null,
        patientId: patient?.id ?? null,
        patientName: patient?.name ?? null,
        lines: lines.map((line) => ({
          serviceId: line.serviceId,
          name: line.name.trim(),
          description: line.description.trim() || null,
          quantity: Number(line.quantity),
          unitPrice: Number(line.unitPrice),
        })),
        discountPercent,
        taxPercent,
        notes: notes.trim() || null,
      });
      onCreated(proforma, createPdf);
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : "Unable to create the proforma",
      );
      setIsSaving(false);
    }
  }

  return (
    <section
      aria-labelledby="proforma-title"
      className="space-y-5 rounded-2xl border border-teal-200 bg-white p-6 shadow-sm"
    >
      <h2 id="proforma-title" className="text-lg font-bold text-slate-900">
        New proforma
      </h2>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <label className="block space-y-1.5 lg:col-span-2">
          <span className="text-sm font-semibold text-slate-700">Owner</span>
          <select
            aria-label="Owner"
            value={ownerId}
            onChange={(event) => {
              setOwnerId(event.target.value);
              setPatientId("");
            }}
            className={inputStyles}
          >
            <option value="">Not in the system (type the name)</option>
            {owners.map((item) => (
              <option key={item.id} value={item.id}>
                {item.firstName} {item.lastName}
                {item.farm ? ` · ${item.farm}` : ""}
              </option>
            ))}
          </select>
        </label>
        {owner ? (
          <label className="block space-y-1.5">
            <span className="text-sm font-semibold text-slate-700">
              Horse (optional)
            </span>
            <select
              aria-label="Horse"
              value={patientId}
              onChange={(event) => setPatientId(event.target.value)}
              className={inputStyles}
            >
              <option value="">—</option>
              {owner.patients.map((patient) => (
                <option key={patient.id} value={patient.id}>
                  {patient.name}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <label className="block space-y-1.5">
            <span className="text-sm font-semibold text-slate-700">
              Client name
            </span>
            <input
              aria-label="Client name"
              value={clientName}
              maxLength={160}
              onChange={(event) => setClientName(event.target.value)}
              className={inputStyles}
            />
          </label>
        )}
        <label className="block space-y-1.5">
          <span className="text-sm font-semibold text-slate-700">Date</span>
          <input
            type="date"
            aria-label="Date"
            value={issuedOn}
            onChange={(event) => setIssuedOn(event.target.value)}
            className={inputStyles}
          />
        </label>
      </div>

      <div className="space-y-3">
        <div className="flex flex-wrap items-end gap-3">
          <label className="block min-w-64 flex-1 space-y-1.5">
            <span className="text-sm font-semibold text-slate-700">
              Add a service
            </span>
            <select
              aria-label="Add a service"
              value=""
              onChange={(event) => addService(event.target.value)}
              className={inputStyles}
            >
              <option value="">Choose a service to add…</option>
              {services.map((service) => (
                <option key={service.id} value={service.id}>
                  {service.name} · {formatMoney(service.price)}
                  {service.unit ? ` ${service.unit}` : ""}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            onClick={() =>
              setLines((list) => [
                ...list,
                {
                  serviceId: null,
                  name: "",
                  description: "",
                  quantity: "1",
                  unitPrice: "",
                },
              ])
            }
            className="rounded-lg border border-teal-600 px-3 py-2 text-sm font-semibold text-teal-700 hover:bg-teal-50"
          >
            + Other item
          </button>
        </div>

        {lines.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">
            No services yet. Choose them above.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead className="text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr className="border-b border-slate-200">
                  <th className="py-2 pr-3">Service</th>
                  <th className="w-24 py-2 pr-3">Qty</th>
                  <th className="w-32 py-2 pr-3">Unit price</th>
                  <th className="w-28 py-2 pr-3 text-right">Total</th>
                  <th className="w-8 py-2" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {lines.map((line, index) => (
                  <tr key={index} className="align-top">
                    <td className="py-2 pr-3">
                      <input
                        aria-label={`Line ${index + 1} name`}
                        value={line.name}
                        maxLength={120}
                        placeholder="Description of the item"
                        onChange={(event) =>
                          setLine(index, { name: event.target.value })
                        }
                        className={inputStyles}
                      />
                    </td>
                    <td className="py-2 pr-3">
                      <input
                        type="number"
                        min={0}
                        step="any"
                        aria-label={`Line ${index + 1} quantity`}
                        value={line.quantity}
                        onChange={(event) =>
                          setLine(index, { quantity: event.target.value })
                        }
                        className={inputStyles}
                      />
                    </td>
                    <td className="py-2 pr-3">
                      <span className="flex items-center gap-1">
                        <span className="text-slate-500">$</span>
                        <input
                          type="number"
                          min={0}
                          step="0.01"
                          aria-label={`Line ${index + 1} unit price`}
                          value={line.unitPrice}
                          onChange={(event) =>
                            setLine(index, { unitPrice: event.target.value })
                          }
                          className={inputStyles}
                        />
                      </span>
                    </td>
                    <td className="py-2 pr-3 pt-4 text-right font-semibold text-slate-900">
                      {formatMoney(totals.lineTotals[index] ?? 0)}
                    </td>
                    <td className="py-2 pt-3">
                      <button
                        type="button"
                        aria-label={`Remove line ${index + 1}`}
                        onClick={() =>
                          setLines((list) => list.filter((_, i) => i !== index))
                        }
                        className="rounded-lg px-2 py-1 text-slate-400 hover:bg-red-50 hover:text-red-700"
                      >
                        ✕
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <label className="block space-y-1.5">
          <span className="text-sm font-semibold text-slate-700">
            Notes (shown on the proforma)
          </span>
          <textarea
            aria-label="Notes"
            value={notes}
            rows={4}
            maxLength={2000}
            placeholder="Validity, payment terms…"
            onChange={(event) => setNotes(event.target.value)}
            className={inputStyles}
          />
        </label>
        <dl className="space-y-2 rounded-xl bg-slate-50 p-4 text-sm">
          <div className="flex justify-between">
            <dt className="text-slate-600">Subtotal</dt>
            <dd className="font-semibold text-slate-900">
              {formatMoney(totals.subtotal)}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-2">
            <dt className="flex items-center gap-2 text-slate-600">
              Discount
              <input
                type="number"
                min={0}
                max={100}
                step="any"
                aria-label="Discount %"
                value={discount}
                onChange={(event) => setDiscount(event.target.value)}
                className="w-16 rounded-md border border-slate-300 px-2 py-1 text-sm"
              />
              %
            </dt>
            <dd className="text-slate-900">−{formatMoney(totals.discount)}</dd>
          </div>
          <div className="flex items-center justify-between gap-2">
            <dt className="flex items-center gap-2 text-slate-600">
              Tax (IVA)
              <input
                type="number"
                min={0}
                max={100}
                step="any"
                aria-label="Tax %"
                value={tax}
                onChange={(event) => setTax(event.target.value)}
                className="w-16 rounded-md border border-slate-300 px-2 py-1 text-sm"
              />
              %
            </dt>
            <dd className="text-slate-900">{formatMoney(totals.tax)}</dd>
          </div>
          <div className="flex justify-between border-t border-slate-200 pt-2 text-base">
            <dt className="font-bold text-slate-900">Total</dt>
            <dd className="font-bold text-teal-800" aria-label="Proforma total">
              {formatMoney(totals.total)}
            </dd>
          </div>
        </dl>
      </div>

      {error && (
        <p
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
        >
          {error}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-100 pt-4">
        <label className="mr-auto flex items-center gap-2 text-sm font-semibold text-slate-700">
          <input
            type="checkbox"
            checked={createPdf}
            onChange={(event) => setCreatePdf(event.target.checked)}
            className="h-4 w-4 accent-teal-600"
          />
          Create PDF
        </label>
        <button
          type="button"
          onClick={onCancel}
          className="rounded-lg border border-slate-300 px-4 py-2 font-semibold text-slate-700 hover:bg-slate-50"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={() => void save()}
          disabled={isSaving}
          className="rounded-lg bg-teal-600 px-4 py-2 font-semibold text-white hover:bg-teal-700 disabled:opacity-50"
        >
          {isSaving ? "Creating…" : "Create proforma"}
        </button>
      </div>
    </section>
  );
}
