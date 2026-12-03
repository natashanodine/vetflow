import { formatVaccineDate } from '../lib/vaccines'
import type { VaccineDueStatus } from '../types/clinic'

/** Red alert for overdue vaccines, amber warning for those due within a month. */
export default function VaccineAlerts({
  status,
  className = '',
}: {
  status: VaccineDueStatus
  className?: string
}) {
  if (status.overdue.length === 0 && status.dueSoon.length === 0) return null
  return (
    <div className={`space-y-2 ${className}`}>
      {status.overdue.length > 0 && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          <p className="font-bold">Vaccines are overdue</p>
          <p className="mt-0.5">
            {status.overdue
              .map((due) => `${due.name} (was due ${formatVaccineDate(due.nextDueOn)})`)
              .join(' · ')}
          </p>
        </div>
      )}
      {status.dueSoon.length > 0 && (
        <div role="status" className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <p className="font-bold">Vaccines coming up this month</p>
          <p className="mt-0.5">
            {status.dueSoon
              .map((due) => `${due.name} (due ${formatVaccineDate(due.nextDueOn)})`)
              .join(' · ')}
          </p>
        </div>
      )}
    </div>
  )
}
