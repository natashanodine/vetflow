import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { getProforma } from "../../api/clinic";
import { EquoraMark } from "../../components/EquoraMark";
import { clinicContact } from "../../components/clinicContact";
import { formatMoney, type Proforma } from "../../lib/billing";

const formatDay = (key: string) =>
  new Intl.DateTimeFormat("es-EC", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${key}T00:00:00Z`));

const quantityText = (value: number) =>
  new Intl.NumberFormat("es-EC", { maximumFractionDigits: 2 }).format(value);

/** A proforma as a printable page (Spanish, like the clinic's other documents). */
export default function ProformaPage() {
  const { proformaId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const [proforma, setProforma] = useState<Proforma | null>(null);
  const [error, setError] = useState<string | null>(null);
  const printOnOpen = Boolean(
    (location.state as { print?: boolean } | null)?.print,
  );

  useEffect(() => {
    if (!proformaId) return;
    let active = true;
    getProforma(proformaId)
      .then((loaded) => active && setProforma(loaded))
      .catch((loadError: unknown) => {
        if (active)
          setError(
            loadError instanceof Error
              ? loadError.message
              : "Unable to load the proforma",
          );
      });
    return () => {
      active = false;
    };
  }, [proformaId]);

  // The PDF's file name comes from the page title.
  useEffect(() => {
    if (!proforma) return;
    const previous = document.title;
    document.title = `Proforma ${proforma.code} – ${proforma.clientName}`;
    return () => {
      document.title = previous;
    };
  }, [proforma]);

  // Opened with "Create PDF" ticked: show the print window (Save as PDF) once.
  useEffect(() => {
    if (!proforma || !printOnOpen) return;
    const timer = window.setTimeout(() => {
      navigate(location.pathname, { replace: true, state: null });
      window.print();
    }, 600);
    return () => window.clearTimeout(timer);
  }, [proforma, printOnOpen, navigate, location.pathname]);

  if (error) {
    return (
      <p
        role="alert"
        className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-700"
      >
        {error}
      </p>
    );
  }
  if (!proforma) return <p className="text-slate-500">Loading proforma…</p>;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link
          to="/app/services"
          className="text-sm font-semibold text-teal-700 hover:underline"
        >
          ← Services
        </Link>
        <button
          type="button"
          onClick={() => window.print()}
          className="rounded-lg bg-teal-600 px-4 py-2 font-semibold text-white hover:bg-teal-700"
        >
          Download PDF
        </button>
      </div>
      <p className="text-sm text-slate-500 print:hidden">
        In the print window choose <strong>Save as PDF</strong> as the
        destination.
      </p>

      <article className="mx-auto max-w-3xl space-y-6 rounded-2xl bg-white p-10 shadow-sm print:max-w-none print:rounded-none print:p-0 print:shadow-none">
        <header className="flex items-start justify-between gap-6 border-b-4 border-teal-600 pb-5">
          <div className="flex flex-col items-center">
            <EquoraMark className="h-16 w-16" />
            <p className="mt-1 font-serif text-2xl tracking-wide text-slate-800">
              EQUORA
            </p>
            <p className="text-[0.6rem] tracking-[0.2em] text-slate-500">
              CIENCIA. CUIDADO. CABALLO.
            </p>
          </div>
          <div className="text-right text-sm text-slate-600">
            <h1 className="font-serif text-2xl font-bold text-slate-900">
              Proforma
            </h1>
            <p className="text-base font-bold text-teal-800">{proforma.code}</p>
            <p>{formatDay(proforma.issuedOn)}</p>
            <p className="mt-2">Tel. {clinicContact.phoneDisplay}</p>
            <p>{clinicContact.instagramHandle}</p>
          </div>
        </header>

        <dl className="grid gap-3 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Cliente
            </dt>
            <dd className="font-semibold text-slate-900">
              {proforma.clientName}
            </dd>
          </div>
          {proforma.patientName && (
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Caballo
              </dt>
              <dd className="font-semibold text-slate-900">
                {proforma.patientName}
              </dd>
            </div>
          )}
        </dl>

        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="bg-teal-600 text-left text-white">
              <th className="px-3 py-2 font-semibold">Descripción</th>
              <th className="w-20 px-3 py-2 text-right font-semibold">Cant.</th>
              <th className="w-28 px-3 py-2 text-right font-semibold">
                P. unitario
              </th>
              <th className="w-28 px-3 py-2 text-right font-semibold">Total</th>
            </tr>
          </thead>
          <tbody>
            {proforma.lines.map((line, index) => (
              <tr
                key={index}
                className="break-inside-avoid border-b border-slate-200"
              >
                <td className="px-3 py-2 text-slate-900">
                  {line.name}
                  {line.description && (
                    <span className="block text-xs text-slate-500">
                      {line.description}
                    </span>
                  )}
                </td>
                <td className="px-3 py-2 text-right">
                  {quantityText(line.quantity)}
                </td>
                <td className="px-3 py-2 text-right">
                  {formatMoney(line.unitPrice)}
                </td>
                <td className="px-3 py-2 text-right font-semibold">
                  {formatMoney(line.total)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="flex justify-end">
          <dl className="w-64 space-y-1.5 text-sm">
            <div className="flex justify-between">
              <dt className="text-slate-600">Subtotal</dt>
              <dd>{formatMoney(proforma.subtotal)}</dd>
            </div>
            {proforma.discountPercent > 0 && (
              <div className="flex justify-between">
                <dt className="text-slate-600">
                  Descuento ({quantityText(proforma.discountPercent)} %)
                </dt>
                <dd>−{formatMoney(proforma.discount)}</dd>
              </div>
            )}
            {proforma.taxPercent > 0 && (
              <div className="flex justify-between">
                <dt className="text-slate-600">
                  IVA ({quantityText(proforma.taxPercent)} %)
                </dt>
                <dd>{formatMoney(proforma.tax)}</dd>
              </div>
            )}
            <div className="flex justify-between border-t-2 border-slate-800 pt-1.5 text-base font-bold">
              <dt>Total</dt>
              <dd>{formatMoney(proforma.total)}</dd>
            </div>
          </dl>
        </div>

        {proforma.notes && (
          <div className="break-inside-avoid text-sm">
            <h2 className="font-semibold text-slate-800">Observaciones</h2>
            <p className="whitespace-pre-line text-slate-700">
              {proforma.notes}
            </p>
          </div>
        )}

        <p className="text-xs text-slate-500">
          Este documento es una proforma (cotización) y no constituye una
          factura.
        </p>
      </article>
    </div>
  );
}
