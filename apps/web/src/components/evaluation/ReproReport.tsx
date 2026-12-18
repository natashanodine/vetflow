import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import type { Evaluation } from '../../api/evaluations'
import {
  embryoGradeOptions,
  embryoStageOptions,
  embryoStageText,
  emptyEmbryoData,
  emptySemenData,
  extenderOptions,
  flushSolutionOptions,
  labelOf,
  semenTypeOptions,
  withEmpty,
  type EmbryoData,
  type SemenData,
} from '../../lib/reproEvaluations'
import { EquoraMark } from '../EquoraMark'

const formatDay = (key: string) =>
  key
    ? new Intl.DateTimeFormat('es-EC', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
        new Date(`${key}T00:00:00Z`),
      )
    : ''

const withUnit = (value: string, unit: string) => (value.trim() ? `${value.trim()} ${unit}` : '')

/** A two-column table like the paper form: label | value, two pairs per row. */
function InfoTable({ rows }: { rows: [string, ReactNode][] }) {
  const pairs: [string, ReactNode][][] = []
  for (let index = 0; index < rows.length; index += 2) pairs.push(rows.slice(index, index + 2))
  return (
    <table className="w-full border-collapse text-sm">
      <tbody>
        {pairs.map((pair, index) => (
          <tr key={index} className="break-inside-avoid">
            {pair.map(([label, value]) => (
              <FragmentCells key={label} label={label} value={value} />
            ))}
            {pair.length === 1 && <td colSpan={2} className="border border-slate-300" />}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function FragmentCells({ label, value }: { label: string; value: ReactNode }) {
  return (
    <>
      <th className="w-[22%] border border-slate-300 bg-slate-50 px-3 py-2 text-left font-semibold text-slate-800">
        {label}
      </th>
      <td className="w-[28%] border border-slate-300 px-3 py-2 text-slate-900">{value || '—'}</td>
    </>
  )
}

/** One label per row (the long tables of the paper forms). */
function RowTable({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <table className="w-full border-collapse text-sm">
      <tbody>
        {rows.map(([label, value]) => (
          <tr key={label} className="break-inside-avoid">
            <th className="w-[38%] border border-slate-300 bg-slate-50 px-3 py-2 text-left align-top font-semibold text-slate-800">
              {label}
            </th>
            <td className="border border-slate-300 px-3 py-2 align-top text-slate-900">{value || '—'}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

/** The options of the paper form, with the chosen one ticked. */
function Checks({ options, value, other }: { options: { value: string; es: string }[]; value: string; other?: string }) {
  return (
    <ul className="space-y-0.5">
      {options.map((option) => {
        const chosen = option.value === value
        return (
          <li key={option.value} className={chosen ? 'font-bold text-slate-900' : 'text-slate-400'}>
            {chosen ? '☑' : '☐'} {option.es}
            {chosen && option.value === 'OTHER' && other?.trim() ? `: ${other.trim()}` : ''}
          </li>
        )
      })}
    </ul>
  )
}

function Heading({ children }: { children: ReactNode }) {
  return <h2 className="pt-2 text-base font-bold text-slate-900">{children}</h2>
}

function SemenReport({ evaluation }: { evaluation: Evaluation }) {
  const data = withEmpty(emptySemenData(), evaluation.data as Partial<SemenData>)
  const extender =
    data.extender === 'OTHER' ? data.extenderOther.trim() || 'Otro' : labelOf(extenderOptions, data.extender, 'es')
  return (
    <>
      <InfoTable
        rows={[
          ['Padrillo', data.patientSnapshot?.name ?? evaluation.patientName ?? ''],
          ['Criadero', data.farm],
          ['Dr. Colecta', data.collectedBy],
          ['Fecha de colecta', formatDay(evaluation.examinedOn)],
          ['# Dosis', data.doses],
          ['Hora de colecta', data.collectionTime],
        ]}
      />
      <RowTable
        rows={[
          ['Volumen por dosis', withUnit(data.volumePerDoseMl, 'ml')],
          [
            'Concentración (sperm/ml)',
            data.concentrationUnknown ? 'Desconocida' : withUnit(data.concentration, 'millones/ml'),
          ],
          ['Motilidad total', withUnit(data.totalMotility, '%')],
          ['Motilidad progresiva', withUnit(data.progressiveMotility, '%')],
          ['Diluyente', extender],
          ['Tipo de semen', labelOf(semenTypeOptions, data.semenType, 'es')],
          ['Tiempo desde la colecta', withUnit(data.hoursSinceCollection, 'horas')],
          ['Motilidad post-envío', withUnit(data.postShippingMotility, '%')],
          [
            'Yeguas asignadas',
            data.mares.filter((mare) => mare.name.trim()).length > 0 ? (
              <ul className="space-y-1">
                {data.mares
                  .filter((mare) => mare.name.trim())
                  .map((mare, index) => (
                    <li key={index}>
                      <span className="font-semibold">{mare.name}</span>
                      {(mare.date || mare.time) &&
                        ` – inseminada ${formatDay(mare.date)}${mare.time ? ` a las ${mare.time}` : ''}`}
                      {mare.note.trim() && ` · ${mare.note.trim()}`}
                    </li>
                  ))}
              </ul>
            ) : (
              ''
            ),
          ],
          ['Notas', <span className="whitespace-pre-line">{data.notes}</span>],
        ]}
      />
    </>
  )
}

function EmbryoReport({ evaluation }: { evaluation: Evaluation }) {
  const data = withEmpty(emptyEmbryoData(evaluation.examinedOn), evaluation.data as Partial<EmbryoData>)
  const solution =
    data.solution === 'OTHER' ? data.solutionOther.trim() || 'Otro' : labelOf(flushSolutionOptions, data.solution, 'es')
  const embryos = data.embryoFound === 'YES' ? data.embryos : []
  return (
    <>
      <InfoTable
        rows={[
          ['Yegua', data.patientSnapshot?.name ?? evaluation.patientName ?? ''],
          ['Dueño', data.patientSnapshot?.owner ?? ''],
          ['Dr.', evaluation.vetName ?? ''],
          ['Fecha', formatDay(evaluation.examinedOn)],
          ['Receptora', data.recipient.name],
          ['Hora', data.time],
        ]}
      />
      <Heading>Lavado</Heading>
      <InfoTable
        rows={[
          ['Fecha de lavado', formatDay(data.flushDate)],
          ['Días post ov.', data.daysPostOvulation ? `${data.daysPostOvulation} días` : ''],
          ['Tipo de solución', solution],
          ['Tipo de sulft.', data.sulftType],
          ['Vol. infusión', withUnit(data.volumeInfused, 'L')],
          ['Vol. recuperado', withUnit(data.volumeRecovered, 'L')],
          ['# de lavados', data.flushCount],
          [
            'Embrión',
            <Checks
              options={[
                { value: 'YES', es: 'Sí' },
                { value: 'NO', es: 'No' },
              ]}
              value={data.embryoFound}
            />,
          ],
        ]}
      />
      {embryos.map((embryo, index) => (
        <div key={index} className="space-y-2">
          <Heading>{embryos.length > 1 ? `Embrión ${index + 1}` : 'Embrión'}</Heading>
          <RowTable
            rows={[
              [
                'Etapa de crecimiento',
                <Checks options={embryoStageOptions} value={embryo.stage} other={embryoStageText(embryo, 'es')} />,
              ],
              ['Tamaño', withUnit(embryo.sizeUm, 'µm')],
              ['Grado', <Checks options={embryoGradeOptions} value={embryo.grade} />],
            ]}
          />
        </div>
      ))}
      <RowTable rows={[['Notas', <span className="whitespace-pre-line">{data.notes}</span>]]} />
    </>
  )
}

/** The printable semen or embryo evaluation, laid out like EQUORA's paper forms. */
export default function ReproReport({ evaluation }: { evaluation: Evaluation }) {
  const title = evaluation.kind === 'SEMEN' ? 'Evaluación de Semen' : 'Evaluación de Embrión'
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link
          to={`/app/evaluations/${evaluation.id}`}
          className="text-sm font-semibold text-teal-700 hover:underline"
        >
          ← Back to the evaluation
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
        In the print window choose <strong>Save as PDF</strong> as the destination.
      </p>

      <article className="mx-auto max-w-3xl space-y-5 rounded-2xl bg-white p-10 shadow-sm print:max-w-none print:rounded-none print:p-0 print:shadow-none">
        <header className="flex items-center justify-between gap-6 pb-4">
          <div className="flex flex-col items-center">
            <EquoraMark className="h-20 w-20" />
            <p className="mt-1 font-serif text-3xl tracking-wide text-slate-800">EQUORA</p>
            <p className="text-[0.6rem] tracking-[0.2em] text-slate-500">CIENCIA. CUIDADO. CABALLO.</p>
          </div>
          <div className="text-right">
            <h1 className="font-serif text-xl font-bold text-slate-900">{title}</h1>
            {evaluation.status === 'DRAFT' && (
              <p className="mt-1 inline-block rounded bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-800">
                BORRADOR
              </p>
            )}
          </div>
        </header>

        {evaluation.kind === 'SEMEN' ? (
          <SemenReport evaluation={evaluation} />
        ) : (
          <EmbryoReport evaluation={evaluation} />
        )}

        <footer className="grid break-inside-avoid gap-8 pt-12 sm:grid-cols-2">
          <div className="border-t border-slate-400 pt-1 text-sm text-slate-600">
            {evaluation.vetName || 'Médico veterinario'} – firma
          </div>
          <div className="border-t border-slate-400 pt-1 text-sm text-slate-600">Fecha</div>
        </footer>
      </article>
    </div>
  )
}
