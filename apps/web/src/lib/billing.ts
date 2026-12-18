/** Services the clinic charges for, and proformas (quotes) made from them. */

export interface ServiceItem {
  id: string;
  name: string;
  description: string | null;
  /** US dollars. */
  price: number;
  /** e.g. "per visit", "per km". */
  unit: string | null;
}

export type ServiceItemInput = Omit<ServiceItem, "id">;

export interface ProformaLine {
  serviceId: string | null;
  name: string;
  description: string | null;
  quantity: number;
  unitPrice: number;
  total: number;
}

export interface Proforma {
  id: string;
  number: number;
  /** "PF-0001" */
  code: string;
  issuedOn: string;
  clientName: string;
  ownerId: string | null;
  patientId: string | null;
  patientName: string | null;
  lines: ProformaLine[];
  discountPercent: number;
  taxPercent: number;
  subtotal: number;
  discount: number;
  tax: number;
  total: number;
  notes: string | null;
  createdByName: string | null;
  createdAt: string;
}

export interface ProformaInput {
  issuedOn?: string;
  clientName: string;
  ownerId: string | null;
  patientId: string | null;
  patientName: string | null;
  lines: Omit<ProformaLine, "total">[];
  discountPercent: number;
  taxPercent: number;
  notes: string | null;
}

const moneyFormat = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});
export const formatMoney = (amount: number) => moneyFormat.format(amount);

const cents = (amount: number) => Math.round(amount * 100);

/** Same sums as the server: discount off the subtotal, then tax on the rest. */
export function proformaTotals(
  lines: { quantity: number; unitPrice: number }[],
  discountPercent: number,
  taxPercent: number,
) {
  const lineTotals = lines.map((line) =>
    Number.isFinite(line.quantity) && Number.isFinite(line.unitPrice)
      ? Math.round(line.quantity * cents(line.unitPrice))
      : 0,
  );
  const subtotal = lineTotals.reduce((sum, value) => sum + value, 0);
  const discount = Math.round((subtotal * (discountPercent || 0)) / 100);
  const tax = Math.round(((subtotal - discount) * (taxPercent || 0)) / 100);
  return {
    lineTotals: lineTotals.map((value) => value / 100),
    subtotal: subtotal / 100,
    discount: discount / 100,
    tax: tax / 100,
    total: (subtotal - discount + tax) / 100,
  };
}
