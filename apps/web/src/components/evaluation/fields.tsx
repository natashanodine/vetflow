import type { ReactNode } from 'react'
import type { Choice, Option, Sides } from '../../lib/rehabEvaluation'

export const inputStyles =
  'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-teal-500 focus:ring-2 focus:ring-teal-100 disabled:bg-slate-100'

/** One numbered section of the form, folded open or closed. */
export function Section({
  id,
  number,
  title,
  hint,
  defaultOpen = false,
  children,
}: {
  id: string
  number: number
  title: string
  hint?: string
  defaultOpen?: boolean
  children: ReactNode
}) {
  return (
    <details
      id={id}
      open={defaultOpen}
      className="group scroll-mt-4 rounded-2xl border border-slate-200 bg-white shadow-sm"
    >
      <summary className="flex cursor-pointer list-none items-center gap-4 p-5 [&::-webkit-details-marker]:hidden">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-teal-50 font-bold text-teal-700">
          {number}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-bold text-slate-900">{title}</span>
          {hint && <span className="block text-sm text-slate-500">{hint}</span>}
        </span>
        <span className="text-xl text-slate-400 transition group-open:rotate-180" aria-hidden="true">
          ▾
        </span>
      </summary>
      <div className="space-y-6 border-t border-slate-100 p-5">{children}</div>
    </details>
  )
}

export function SubHeading({ children }: { children: ReactNode }) {
  return <h3 className="text-sm font-bold uppercase tracking-wide text-slate-500">{children}</h3>
}

export function Field({
  label,
  children,
  className = '',
}: {
  label: string
  children: ReactNode
  className?: string
}) {
  return (
    <label className={`block space-y-1.5 ${className}`}>
      <span className="text-sm font-semibold text-slate-700">{label}</span>
      {children}
    </label>
  )
}

export function Select({
  value,
  options,
  onChange,
  label,
  placeholder = '—',
  disabled,
}: {
  value: string
  options: readonly Option[]
  onChange: (value: string) => void
  label: string
  placeholder?: string
  disabled?: boolean
}) {
  return (
    <select
      aria-label={label}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      disabled={disabled}
      className={inputStyles}
    >
      <option value="">{placeholder}</option>
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  )
}

export function Text({
  value,
  onChange,
  label,
  placeholder,
  disabled,
  maxLength = 500,
}: {
  value: string
  onChange: (value: string) => void
  label: string
  placeholder?: string
  disabled?: boolean
  maxLength?: number
}) {
  return (
    <input
      aria-label={label}
      value={value}
      maxLength={maxLength}
      placeholder={placeholder}
      onChange={(event) => onChange(event.target.value)}
      disabled={disabled}
      className={inputStyles}
    />
  )
}

export function TextArea({
  value,
  onChange,
  label,
  rows = 3,
  placeholder,
  disabled,
}: {
  value: string
  onChange: (value: string) => void
  label: string
  rows?: number
  placeholder?: string
  disabled?: boolean
}) {
  return (
    <textarea
      aria-label={label}
      value={value}
      rows={rows}
      maxLength={5000}
      placeholder={placeholder}
      onChange={(event) => onChange(event.target.value)}
      disabled={disabled}
      className={inputStyles}
    />
  )
}

/** A labelled dropdown with a note beside it (e.g. a gait item). */
export function ChoiceRow({
  label,
  options,
  value,
  onChange,
  disabled,
}: {
  label: string
  options: readonly Option[]
  value: Choice
  onChange: (value: Choice) => void
  disabled?: boolean
}) {
  return (
    <div className="grid items-center gap-2 sm:grid-cols-[minmax(10rem,14rem)_minmax(10rem,14rem)_1fr]">
      <span className="text-sm font-semibold text-slate-700">{label}</span>
      <Select
        label={label}
        value={value.value}
        options={options}
        onChange={(next) => onChange({ ...value, value: next })}
        disabled={disabled}
      />
      <Text
        label={`${label} note`}
        value={value.note}
        placeholder="Note"
        onChange={(note) => onChange({ ...value, note })}
        disabled={disabled}
      />
    </div>
  )
}

/** A table of rows scored on the left and right, with a note per row. */
export function SidesTable({
  rows,
  values,
  options,
  onChange,
  firstColumn,
  disabled,
}: {
  rows: readonly (readonly [string, string, ...unknown[]])[]
  values: Record<string, Sides>
  options: readonly Option[]
  onChange: (key: string, value: Sides) => void
  firstColumn: string
  disabled?: boolean
}) {
  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200">
      <table className="w-full min-w-[640px] text-sm">
        <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
          <tr>
            <th className="px-3 py-2">{firstColumn}</th>
            <th className="px-3 py-2">Left</th>
            <th className="px-3 py-2">Right</th>
            <th className="px-3 py-2">Note</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map(([key, label]) => {
            const value = values[key] ?? { left: '', right: '', note: '' }
            return (
              <tr key={key}>
                <th scope="row" className="px-3 py-2 text-left font-semibold text-slate-700">
                  {label}
                </th>
                <td className="px-3 py-2">
                  <Select
                    label={`${label} left`}
                    value={value.left}
                    options={options}
                    onChange={(left) => onChange(key, { ...value, left })}
                    disabled={disabled}
                  />
                </td>
                <td className="px-3 py-2">
                  <Select
                    label={`${label} right`}
                    value={value.right}
                    options={options}
                    onChange={(right) => onChange(key, { ...value, right })}
                    disabled={disabled}
                  />
                </td>
                <td className="px-3 py-2">
                  <Text
                    label={`${label} note`}
                    value={value.note}
                    placeholder="Note"
                    onChange={(note) => onChange(key, { ...value, note })}
                    disabled={disabled}
                  />
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

/** A list of short texts with "+ Add" and remove buttons. */
export function ListInput({
  label,
  values,
  onChange,
  placeholder,
  addLabel = '+ Add',
  numbered = false,
  disabled,
}: {
  label: string
  values: string[]
  onChange: (values: string[]) => void
  placeholder?: string
  addLabel?: string
  numbered?: boolean
  disabled?: boolean
}) {
  const items = values.length === 0 ? [''] : values
  return (
    <div className="space-y-2">
      <span className="text-sm font-semibold text-slate-700">{label}</span>
      {items.map((value, index) => (
        <div key={index} className="flex items-center gap-2">
          {numbered && <span className="w-5 text-right text-sm text-slate-400">{index + 1}.</span>}
          <Text
            label={`${label} ${index + 1}`}
            value={value}
            placeholder={placeholder}
            onChange={(next) => onChange(items.map((item, i) => (i === index ? next : item)))}
            disabled={disabled}
          />
          {items.length > 1 && (
            <button
              type="button"
              aria-label={`Remove ${label} ${index + 1}`}
              onClick={() => onChange(items.filter((_, i) => i !== index))}
              disabled={disabled}
              className="rounded-lg px-2 py-1 text-slate-400 hover:bg-red-50 hover:text-red-700"
            >
              ✕
            </button>
          )}
        </div>
      ))}
      <button
        type="button"
        onClick={() => onChange([...items, ''])}
        disabled={disabled}
        className="text-sm font-semibold text-teal-700 hover:underline"
      >
        {addLabel}
      </button>
    </div>
  )
}
