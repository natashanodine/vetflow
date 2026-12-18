import type { CreateOwnerInput, CreatePatientInput } from '../types/clinic'

/** What the form will save against: a patient that exists, or one to create. */
export type PatientChoice =
  | { mode: 'EXISTING'; patientId: string }
  | {
      mode: 'NEW'
      patient: CreatePatientInput
      owner: { mode: 'EXISTING'; ownerId: string } | { mode: 'NEW'; input: CreateOwnerInput }
    }

export function emptyNewPatient(): PatientChoice {
  return {
    mode: 'NEW',
    patient: { name: '', species: 'HORSE', sex: 'UNKNOWN', breed: '', color: '', dateOfBirth: '' },
    owner: { mode: 'EXISTING', ownerId: '' },
  }
}

/** Says what is missing before a new patient can be created, or null. */
export function newPatientProblem(choice: PatientChoice): string | null {
  if (choice.mode === 'EXISTING') return choice.patientId ? null : 'Choose the patient.'
  if (!choice.patient.name.trim()) return 'Enter the new patient’s name.'
  if (choice.owner.mode === 'EXISTING') return choice.owner.ownerId ? null : 'Choose the owner.'
  const owner = choice.owner.input
  if (!owner.firstName.trim() || !owner.lastName.trim() || !owner.phone.trim()) {
    return 'Enter the new owner’s first name, last name and phone.'
  }
  return null
}
