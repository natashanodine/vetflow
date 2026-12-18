import { useEffect, useState } from 'react'
import { getOwners, getPatients } from '../../api/clinic'
import { emptyNewPatient, type PatientChoice } from '../../lib/evaluationPatient'
import type { CreateOwnerInput, Owner, Patient } from '../../types/clinic'
import { Field, inputStyles } from './fields'

function Toggle({
  value,
  options,
  onChange,
  label,
}: {
  value: string
  options: [string, string][]
  onChange: (value: string) => void
  label: string
}) {
  return (
    <div role="group" aria-label={label} className="inline-flex rounded-lg bg-slate-100 p-1">
      {options.map(([key, text]) => (
        <button
          key={key}
          type="button"
          aria-pressed={value === key}
          onClick={() => onChange(key)}
          className={`rounded-md px-3 py-1.5 text-sm font-semibold transition ${
            value === key ? 'bg-white text-teal-800 shadow-sm' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          {text}
        </button>
      ))}
    </div>
  )
}

export default function PatientPicker({
  value,
  onChange,
}: {
  value: PatientChoice
  onChange: (value: PatientChoice) => void
}) {
  const [patients, setPatients] = useState<Patient[]>([])
  const [owners, setOwners] = useState<Owner[]>([])

  useEffect(() => {
    getPatients().then(setPatients).catch(() => setPatients([]))
    getOwners().then(setOwners).catch(() => setOwners([]))
  }, [])

  const sortedPatients = [...patients].sort((a, b) => a.name.localeCompare(b.name))
  const sortedOwners = [...owners].sort((a, b) =>
    `${a.lastName} ${a.firstName}`.localeCompare(`${b.lastName} ${b.firstName}`),
  )

  return (
    <div className="space-y-4">
      <Toggle
        label="Patient"
        value={value.mode}
        options={[
          ['EXISTING', 'Existing patient'],
          ['NEW', 'New patient'],
        ]}
        onChange={(mode) =>
          onChange(mode === 'EXISTING' ? { mode: 'EXISTING', patientId: '' } : emptyNewPatient())
        }
      />

      {value.mode === 'EXISTING' ? (
        <Field label="Patient">
          <select
            aria-label="Patient"
            value={value.patientId}
            onChange={(event) => onChange({ mode: 'EXISTING', patientId: event.target.value })}
            className={inputStyles}
          >
            <option value="">Select a patient</option>
            {sortedPatients.map((patient) => (
              <option key={patient.id} value={patient.id}>
                {patient.name} · {patient.owner.firstName} {patient.owner.lastName}
                {patient.owner.farm ? ` · ${patient.owner.farm}` : ''}
              </option>
            ))}
          </select>
        </Field>
      ) : (
        <div className="space-y-5 rounded-xl bg-slate-50 p-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Field label="Patient name">
              <input
                aria-label="Patient name"
                value={value.patient.name}
                maxLength={80}
                onChange={(event) =>
                  onChange({ ...value, patient: { ...value.patient, name: event.target.value } })
                }
                className={inputStyles}
              />
            </Field>
            <Field label="Breed">
              <input
                aria-label="Breed"
                value={value.patient.breed ?? ''}
                maxLength={80}
                onChange={(event) =>
                  onChange({ ...value, patient: { ...value.patient, breed: event.target.value } })
                }
                className={inputStyles}
              />
            </Field>
            <Field label="Sex">
              <select
                aria-label="Sex"
                value={value.patient.sex ?? 'UNKNOWN'}
                onChange={(event) =>
                  onChange({ ...value, patient: { ...value.patient, sex: event.target.value } })
                }
                className={inputStyles}
              >
                <option value="FEMALE">Female (mare)</option>
                <option value="MALE">Male (stallion / gelding)</option>
                <option value="UNKNOWN">Unknown</option>
              </select>
            </Field>
            <Field label="Date of birth">
              <input
                type="date"
                aria-label="Date of birth"
                value={value.patient.dateOfBirth ?? ''}
                onChange={(event) =>
                  onChange({ ...value, patient: { ...value.patient, dateOfBirth: event.target.value } })
                }
                className={inputStyles}
              />
            </Field>
            <Field label="Color">
              <input
                aria-label="Color"
                value={value.patient.color ?? ''}
                maxLength={80}
                onChange={(event) =>
                  onChange({ ...value, patient: { ...value.patient, color: event.target.value } })
                }
                className={inputStyles}
              />
            </Field>
          </div>

          <div className="space-y-3">
            <Toggle
              label="Owner"
              value={value.owner.mode}
              options={[
                ['EXISTING', 'Existing owner'],
                ['NEW', 'New owner'],
              ]}
              onChange={(mode) =>
                onChange({
                  ...value,
                  owner:
                    mode === 'EXISTING'
                      ? { mode: 'EXISTING', ownerId: '' }
                      : { mode: 'NEW', input: { firstName: '', lastName: '', phone: '', email: '', farm: '' } },
                })
              }
            />
            {value.owner.mode === 'EXISTING' ? (
              <Field label="Owner">
                <select
                  aria-label="Owner"
                  value={value.owner.ownerId}
                  onChange={(event) =>
                    onChange({ ...value, owner: { mode: 'EXISTING', ownerId: event.target.value } })
                  }
                  className={inputStyles}
                >
                  <option value="">Select an owner</option>
                  {sortedOwners.map((owner) => (
                    <option key={owner.id} value={owner.id}>
                      {owner.firstName} {owner.lastName}
                      {owner.farm ? ` · ${owner.farm}` : ''}
                    </option>
                  ))}
                </select>
              </Field>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {(
                  [
                    ['firstName', 'Owner first name'],
                    ['lastName', 'Owner last name'],
                    ['phone', 'Owner phone'],
                    ['email', 'Owner email'],
                    ['farm', 'Hacienda / Finca'],
                  ] as const
                ).map(([key, label]) => {
                  const owner = value.owner as { mode: 'NEW'; input: CreateOwnerInput }
                  return (
                    <Field key={key} label={label}>
                      <input
                        aria-label={label}
                        type={key === 'email' ? 'email' : key === 'phone' ? 'tel' : 'text'}
                        value={owner.input[key] ?? ''}
                        maxLength={120}
                        onChange={(event) =>
                          onChange({
                            ...value,
                            owner: { mode: 'NEW', input: { ...owner.input, [key]: event.target.value } },
                          })
                        }
                        className={inputStyles}
                      />
                    </Field>
                  )
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
