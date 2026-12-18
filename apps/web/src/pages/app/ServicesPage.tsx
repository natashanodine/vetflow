import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  createServiceItem,
  deleteProforma,
  deleteServiceItem,
  getProformas,
  getServiceItems,
  updateServiceItem,
} from "../../api/clinic";
import { useCan } from "../../auth/hooks";
import ProformaBuilder from "../../components/ProformaBuilder";
import {
  formatMoney,
  type Proforma,
  type ServiceItem,
} from "../../lib/billing";

const inputStyles =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-teal-500 focus:ring-2 focus:ring-teal-100";

interface Draft {
  name: string;
  description: string;
  price: string;
  unit: string;
}

const emptyDraft: Draft = { name: "", description: "", price: "", unit: "" };

const formatDay = (key: string) =>
  new Intl.DateTimeFormat(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${key}T00:00:00Z`));

/** Add or edit one service: a row of fields. */
function ServiceForm({
  initial,
  onCancel,
  onSaved,
}: {
  initial: ServiceItem | null;
  onCancel: () => void;
  onSaved: (service: ServiceItem) => void;
}) {
  const [draft, setDraft] = useState<Draft>(
    initial
      ? {
          name: initial.name,
          description: initial.description ?? "",
          price: initial.price.toFixed(2),
          unit: initial.unit ?? "",
        }
      : emptyDraft,
  );
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const set = (key: keyof Draft, value: string) =>
    setDraft((d) => ({ ...d, [key]: value }));

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!draft.name.trim()) return setError("Enter the service’s name.");
    const price = Number(draft.price);
    if (draft.price.trim() === "" || !(price >= 0))
      return setError("Enter the price.");
    setIsSaving(true);
    setError(null);
    const input = {
      name: draft.name.trim(),
      description: draft.description.trim() || null,
      price,
      unit: draft.unit.trim() || null,
    };
    try {
      onSaved(
        initial
          ? await updateServiceItem(initial.id, input)
          : await createServiceItem(input),
      );
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : "Unable to save the service",
      );
      setIsSaving(false);
    }
  }

  return (
    <form
      onSubmit={(event) => void save(event)}
      aria-label={initial ? `Edit ${initial.name}` : "New service"}
      className="space-y-3 rounded-xl border border-teal-200 bg-teal-50/40 p-4"
    >
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1.4fr_8rem_9rem]">
        <input
          aria-label="Service name"
          value={draft.name}
          maxLength={120}
          placeholder="Service (e.g. Farm visit)"
          onChange={(event) => set("name", event.target.value)}
          className={inputStyles}
        />
        <input
          aria-label="Service description"
          value={draft.description}
          maxLength={500}
          placeholder="Description (optional)"
          onChange={(event) => set("description", event.target.value)}
          className={inputStyles}
        />
        <span className="flex items-center gap-1">
          <span className="text-slate-500">$</span>
          <input
            type="number"
            min={0}
            step="0.01"
            aria-label="Price"
            value={draft.price}
            placeholder="0.00"
            onChange={(event) => set("price", event.target.value)}
            className={inputStyles}
          />
        </span>
        <input
          aria-label="Unit"
          value={draft.unit}
          maxLength={40}
          placeholder="per visit, per km…"
          onChange={(event) => set("unit", event.target.value)}
          className={inputStyles}
        />
      </div>
      {error && (
        <p role="alert" className="text-sm font-medium text-red-700">
          {error}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={isSaving}
          className="rounded-lg bg-teal-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-50"
        >
          {isSaving ? "Saving…" : "Save service"}
        </button>
      </div>
    </form>
  );
}

export default function ServicesPage() {
  const canEdit = useCan("editRecords");
  const navigate = useNavigate();
  const [services, setServices] = useState<ServiceItem[] | null>(null);
  const [proformas, setProformas] = useState<Proforma[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  /** null = closed, 'new' = adding, or the id being edited. */
  const [editing, setEditing] = useState<string | null>(null);
  const [isBuilding, setIsBuilding] = useState(false);

  useEffect(() => {
    const fail = (loadError: unknown) =>
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Unable to load services",
      );
    getServiceItems().then(setServices).catch(fail);
    getProformas().then(setProformas).catch(fail);
  }, []);

  function saved(service: ServiceItem) {
    setServices((list) =>
      [...(list ?? []).filter((item) => item.id !== service.id), service].sort(
        (a, b) => a.name.localeCompare(b.name),
      ),
    );
    setEditing(null);
  }

  async function removeService(service: ServiceItem) {
    if (!window.confirm(`Delete “${service.name}” from the services list?`))
      return;
    try {
      await deleteServiceItem(service.id);
      setServices(
        (list) => list?.filter((item) => item.id !== service.id) ?? null,
      );
    } catch (deleteError) {
      setError(
        deleteError instanceof Error
          ? deleteError.message
          : "Unable to delete the service",
      );
    }
  }

  async function removeProforma(proforma: Proforma) {
    if (!window.confirm(`Delete proforma ${proforma.code}?`)) return;
    try {
      await deleteProforma(proforma.id);
      setProformas(
        (list) => list?.filter((item) => item.id !== proforma.id) ?? null,
      );
    } catch (deleteError) {
      setError(
        deleteError instanceof Error
          ? deleteError.message
          : "Unable to delete the proforma",
      );
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wide text-teal-700">
            Clinic
          </p>
          <h1 className="text-3xl font-bold text-slate-950">Services</h1>
          <p className="mt-1 text-slate-600">
            The services the clinic offers and their prices, and proformas made
            from them.
          </p>
        </div>
        {!isBuilding && (
          <button
            type="button"
            onClick={() => {
              setIsBuilding(true);
              setNotice(null);
            }}
            disabled={!services || services.length === 0}
            title={
              services && services.length === 0
                ? "Add services first"
                : undefined
            }
            className="rounded-lg bg-teal-600 px-4 py-2 font-semibold text-white hover:bg-teal-700 disabled:opacity-50"
          >
            Create proforma
          </button>
        )}
      </div>

      {notice && (
        <p
          role="status"
          className="rounded-lg bg-teal-50 px-4 py-3 text-sm font-medium text-teal-900"
        >
          {notice}
        </p>
      )}
      {error && (
        <p
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
        >
          {error}
        </p>
      )}

      {isBuilding && services && (
        <ProformaBuilder
          services={services}
          onCancel={() => setIsBuilding(false)}
          onCreated={(proforma, createPdf) => {
            setIsBuilding(false);
            setProformas((list) => [proforma, ...(list ?? [])]);
            if (createPdf) {
              navigate(`/app/proformas/${proforma.id}`, {
                state: { print: true },
              });
            } else {
              setNotice(
                `Proforma ${proforma.code} created: ${formatMoney(proforma.total)}.`,
              );
            }
          }}
        />
      )}

      <section
        aria-labelledby="services-title"
        className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="services-title" className="text-lg font-bold text-slate-900">
            Services and prices
          </h2>
          {canEdit && editing === null && (
            <button
              type="button"
              onClick={() => setEditing("new")}
              className="rounded-lg bg-teal-600 px-3 py-2 text-sm font-semibold text-white hover:bg-teal-700"
            >
              + Add service
            </button>
          )}
        </div>

        {editing === "new" && (
          <div className="mt-4">
            <ServiceForm
              initial={null}
              onCancel={() => setEditing(null)}
              onSaved={saved}
            />
          </div>
        )}

        {services === null ? (
          <p className="mt-4 text-sm text-slate-500">Loading…</p>
        ) : services.length === 0 ? (
          <p className="mt-4 text-sm text-slate-500">No services yet.</p>
        ) : (
          <ul className="mt-4 divide-y divide-slate-100">
            {services.map((service) =>
              editing === service.id ? (
                <li key={service.id} className="py-3">
                  <ServiceForm
                    initial={service}
                    onCancel={() => setEditing(null)}
                    onSaved={saved}
                  />
                </li>
              ) : (
                <li
                  key={service.id}
                  className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3"
                >
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-slate-900">
                      {service.name}
                    </p>
                    {service.description && (
                      <p className="text-sm text-slate-500">
                        {service.description}
                      </p>
                    )}
                  </div>
                  <p className="text-right">
                    <span className="font-bold text-slate-900">
                      {formatMoney(service.price)}
                    </span>
                    {service.unit && (
                      <span className="text-sm text-slate-500">
                        {" "}
                        {service.unit}
                      </span>
                    )}
                  </p>
                  {canEdit && (
                    <span className="flex gap-3">
                      <button
                        type="button"
                        onClick={() => setEditing(service.id)}
                        className="text-sm font-semibold text-teal-700 hover:underline"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => void removeService(service)}
                        className="text-sm font-semibold text-red-700 hover:underline"
                      >
                        Delete
                      </button>
                    </span>
                  )}
                </li>
              ),
            )}
          </ul>
        )}
      </section>

      <section
        aria-labelledby="proformas-title"
        className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
      >
        <h2 id="proformas-title" className="text-lg font-bold text-slate-900">
          Proformas
        </h2>
        {proformas === null ? (
          <p className="mt-4 text-sm text-slate-500">Loading…</p>
        ) : proformas.length === 0 ? (
          <p className="mt-4 text-sm text-slate-500">No proformas yet.</p>
        ) : (
          <ul className="mt-4 divide-y divide-slate-100">
            {proformas.map((proforma) => (
              <li
                key={proforma.id}
                className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3"
              >
                <Link
                  to={`/app/proformas/${proforma.id}`}
                  className="min-w-0 flex-1 font-semibold text-slate-900 hover:text-teal-700"
                >
                  {proforma.code} · {proforma.clientName}
                  {proforma.patientName && (
                    <span className="font-normal text-slate-500">
                      {" "}
                      · {proforma.patientName}
                    </span>
                  )}
                  <span className="font-normal text-slate-500">
                    {" "}
                    · {formatDay(proforma.issuedOn)}
                  </span>
                </Link>
                <span className="font-bold text-slate-900">
                  {formatMoney(proforma.total)}
                </span>
                <Link
                  to={`/app/proformas/${proforma.id}`}
                  className="text-sm font-semibold text-teal-700 hover:underline"
                >
                  PDF
                </Link>
                {canEdit && (
                  <button
                    type="button"
                    onClick={() => void removeProforma(proforma)}
                    className="text-sm font-semibold text-red-700 hover:underline"
                  >
                    Delete
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
