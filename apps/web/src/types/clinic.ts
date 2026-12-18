export interface PatientSummary {
  id: string
  name: string
  species: string
  breed: string | null
}

export interface Owner {
  id: string
  firstName: string
  lastName: string
  email: string | null
  phone: string
  address: string | null
  /** Hacienda / finca where the horses are kept. */
  farm: string | null
  patients: PatientSummary[]
  createdAt: string
  updatedAt: string
}

export interface Patient {
  id: string
  ownerId: string
  name: string
  species: string
  breed: string | null
  weightKg: number | null
  sex: string
  isNeutered: boolean
  dateOfBirth: string | null
  color: string | null
  microchip: string | null
  responsibleVetId: string | null
  responsibleVet: { id: string; name: string } | null
  /** The profile picture (one of the patient's uploaded images), if any. */
  photoAttachmentId: string | null
  photoUrl: string | null
  createdAt: string
  updatedAt: string
  owner: {
    id: string
    firstName: string
    lastName: string
    email: string | null
    phone: string
    farm: string | null
  }
}

export interface CreateOwnerInput {
  firstName: string
  lastName: string
  phone: string
  email?: string
  address?: string
  farm?: string
}

export interface CreatePatientInput {
  name: string
  species: string
  sex?: string
  isNeutered?: boolean
  breed?: string
  weightKg?: number | null
  dateOfBirth?: string
  color?: string
  microchip?: string
}

export interface Attachment {
  id: string
  patientId: string
  appointmentId: string | null
  fileName: string
  contentType: string
  sizeBytes: number
  note: string | null
  createdAt: string
  uploadedByName: string | null
  url: string
}

export interface UpdateOwnerInput {
  firstName?: string
  lastName?: string
  phone?: string
  email?: string
  address?: string
  farm?: string
}

export interface UpdatePatientInput {
  ownerId?: string
  name?: string
  species?: string
  breed?: string
  weightKg?: number | null
  sex?: string
  isNeutered?: boolean
  dateOfBirth?: string
  color?: string
  microchip?: string
  responsibleVetId?: string | null
  /** One of the patient's image files; null removes the profile picture. */
  photoAttachmentId?: string | null
}

export interface Vet {
  id: string
  name: string
  role: ClinicRole
}

export type MedicalRecordType =
  | 'EXAMINATION'
  | 'DIAGNOSIS'
  | 'TREATMENT'
  | 'VACCINATION'
  | 'PROCEDURE'
  | 'LAB_RESULT'
  | 'NOTE'

export interface MedicalRecord {
  id: string
  patientId: string
  appointmentId: string | null
  type: MedicalRecordType
  recordedAt: string
  title: string
  description: string | null
  weightKg: number | null
  temperatureC: number | null
  authorName: string | null
  createdAt: string
  updatedAt: string
}

export interface MedicalRecordInput {
  type: MedicalRecordType
  recordedAt: string
  title: string
  description: string
  weightKg: number | null
  temperatureC: number | null
  appointmentId: string | null
}

export type ClinicRole = 'ADMIN' | 'VETERINARIAN' | 'STAFF'

export interface TeamMember {
  userId: string
  name: string
  email: string
  isActive: boolean
  role: ClinicRole
  isVeterinarian: boolean
  addedAt: string
}

export interface TeamMemberInput {
  name?: string
  email?: string
  password?: string
  role?: ClinicRole
  isActive?: boolean
  isVeterinarian?: boolean
}

export interface Medication {
  id: string
  patientId: string
  /** The visit it was started at, if any. */
  appointmentId: string | null
  name: string
  dose: string | null
  frequency: string | null
  instructions: string | null
  /** "YYYY-MM-DD" */
  startDate: string
  endDate: string | null
  /** Set when it was stopped early. */
  stoppedOn: string | null
  /** Not stopped and the end date (if any) hasn't passed. */
  isActive: boolean
  prescribedByName: string | null
  createdAt: string
  updatedAt: string
}

/** A current medication with the patient's name (clinic-wide list). */
export interface ActiveMedication extends Medication {
  patientName: string
}

export interface MedicationInput {
  name?: string
  dose?: string | null
  frequency?: string | null
  instructions?: string | null
  startDate?: string
  endDate?: string | null
  stoppedOn?: string | null
  appointmentId?: string | null
}

export type VaccineIntervalUnit = 'DAYS' | 'WEEKS' | 'MONTHS' | 'YEARS'

/** A vaccine the clinic uses (set up on the Treatment plans page). */
export interface VaccineType {
  id: string
  name: string
  /** Needs re-applying (a booster). */
  repeats: boolean
  intervalValue: number | null
  intervalUnit: VaccineIntervalUnit | null
}

export interface VaccineTypeInput {
  name?: string
  repeats?: boolean
  intervalValue?: number | null
  intervalUnit?: VaccineIntervalUnit | null
}

/** A vaccine given to a patient. */
export interface Vaccination {
  id: string
  patientId: string
  appointmentId: string | null
  vaccineTypeId: string | null
  name: string
  /** "YYYY-MM-DD" */
  givenOn: string
  /** When the next dose is due; null if it doesn't repeat. */
  nextDueOn: string | null
  notes: string | null
  givenByName: string | null
  createdAt: string
}

export interface VaccinationInput {
  name: string
  givenOn: string
  vaccineTypeId?: string | null
  nextDueOn?: string | null
  notes?: string | null
  appointmentId?: string | null
}

export interface VaccineDue {
  name: string
  nextDueOn: string
}

/** Vaccines overdue, and due within the next month (latest dose of each vaccine). */
export interface VaccineDueStatus {
  overdue: VaccineDue[]
  dueSoon: VaccineDue[]
}

export interface PatientVaccinations extends VaccineDueStatus {
  vaccinations: Vaccination[]
}

export interface PatientVaccinesDue extends VaccineDueStatus {
  patientId: string
  patientName: string
}
