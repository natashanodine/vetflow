import { Schema, model } from 'mongoose'
import { uuidId } from '../lib/db.js'

export const species = ['DOG', 'CAT', 'HORSE', 'BIRD', 'RABBIT', 'REPTILE', 'OTHER'] as const
export const sexes = ['MALE', 'FEMALE', 'UNKNOWN'] as const
export const recordTypes = [
  'EXAMINATION',
  'DIAGNOSIS',
  'TREATMENT',
  'VACCINATION',
  'PROCEDURE',
  'LAB_RESULT',
  'NOTE',
] as const

export type Species = (typeof species)[number]
export type Sex = (typeof sexes)[number]
export type RecordType = (typeof recordTypes)[number]

// Optional fields are left out of the document when empty, and serializers
// turn them into null so the API looks the same as before.

export interface OwnerDoc {
  _id: string
  firstName: string
  lastName: string
  email?: string
  phone: string
  address?: string
  /** Hacienda / finca (farm or ranch) where the horses are kept. */
  farm?: string
  createdAt: Date
  updatedAt: Date
}

const ownerSchema = new Schema<OwnerDoc>(
  {
    _id: uuidId,
    firstName: { type: String, required: true, maxlength: 100 },
    lastName: { type: String, required: true, maxlength: 100 },
    email: { type: String, maxlength: 255, unique: true, sparse: true },
    phone: { type: String, required: true, maxlength: 30 },
    address: { type: String, maxlength: 500 },
    farm: { type: String, maxlength: 160 },
  },
  { timestamps: true, versionKey: false },
)
ownerSchema.index({ lastName: 1, firstName: 1 })

export const Owner = model<OwnerDoc>('Owner', ownerSchema, 'owners')

export interface PatientDoc {
  _id: string
  ownerId: string
  name: string
  species: Species
  breed?: string
  sex: Sex
  isNeutered: boolean
  dateOfBirth?: Date
  color?: string
  weightKg?: number
  microchip?: string
  /** User id (identity-service) of the vet responsible for this patient. */
  responsibleVetId?: string
  /** The patient's profile picture: one of its uploaded image files. */
  photoAttachmentId?: string
  createdAt: Date
  updatedAt: Date
}

const patientSchema = new Schema<PatientDoc>(
  {
    _id: uuidId,
    ownerId: { type: String, required: true, index: true },
    name: { type: String, required: true, maxlength: 100, index: true },
    species: { type: String, enum: species, required: true },
    breed: { type: String, maxlength: 100 },
    sex: { type: String, enum: sexes, default: 'UNKNOWN' },
    isNeutered: { type: Boolean, default: false },
    dateOfBirth: { type: Date },
    color: { type: String, maxlength: 100 },
    weightKg: { type: Number, min: 0, max: 2000 },
    microchip: { type: String, maxlength: 100, unique: true, sparse: true },
    responsibleVetId: { type: String, index: true },
    photoAttachmentId: { type: String },
  },
  { timestamps: true, versionKey: false },
)

export const Patient = model<PatientDoc>('Patient', patientSchema, 'patients')

export interface MedicalRecordDoc {
  _id: string
  patientId: string
  /** Appointment id (scheduling-service), when the entry relates to one. */
  appointmentId?: string
  authorId?: string
  authorName?: string
  type: RecordType
  recordedAt: Date
  title: string
  description?: string
  weightKg?: number
  temperatureC?: number
  createdAt: Date
  updatedAt: Date
}

const medicalRecordSchema = new Schema<MedicalRecordDoc>(
  {
    _id: uuidId,
    patientId: { type: String, required: true },
    appointmentId: { type: String, index: true },
    authorId: { type: String },
    authorName: { type: String, maxlength: 160 },
    type: { type: String, enum: recordTypes, default: 'EXAMINATION' },
    recordedAt: { type: Date, required: true },
    title: { type: String, required: true, maxlength: 160 },
    description: { type: String, maxlength: 20000 },
    weightKg: { type: Number },
    temperatureC: { type: Number },
  },
  { timestamps: true, versionKey: false },
)
medicalRecordSchema.index({ patientId: 1, recordedAt: -1 })

export const MedicalRecord = model<MedicalRecordDoc>(
  'MedicalRecord',
  medicalRecordSchema,
  'medical_records',
)

export interface AttachmentDoc {
  _id: string
  patientId: string
  /** Appointment id (scheduling-service), when the file relates to one. */
  appointmentId?: string
  uploadedById?: string
  uploadedByName?: string
  fileName: string
  contentType: string
  sizeBytes: number
  storageKey: string
  note?: string
  createdAt: Date
}

const attachmentSchema = new Schema<AttachmentDoc>(
  {
    _id: uuidId,
    patientId: { type: String, required: true },
    appointmentId: { type: String, index: true },
    uploadedById: { type: String },
    uploadedByName: { type: String, maxlength: 160 },
    fileName: { type: String, required: true, maxlength: 255 },
    contentType: { type: String, required: true, maxlength: 100 },
    sizeBytes: { type: Number, required: true },
    storageKey: { type: String, required: true, unique: true, maxlength: 500 },
    note: { type: String, maxlength: 500 },
  },
  { timestamps: { createdAt: true, updatedAt: false }, versionKey: false },
)
attachmentSchema.index({ patientId: 1, createdAt: -1 })

export const Attachment = model<AttachmentDoc>(
  'Attachment',
  attachmentSchema,
  'attachments',
)

export interface MedicationDoc {
  _id: string
  patientId: string
  /** The visit (scheduling-service appointment) it was started at, if any. */
  appointmentId?: string
  name: string
  /** e.g. "10 ml", "2 tablets" */
  dose?: string
  /** e.g. "Twice a day" */
  frequency?: string
  instructions?: string
  /** Calendar dates, stored as UTC midnight. */
  startDate: Date
  endDate?: Date
  /** Set when it was stopped early. */
  stoppedOn?: Date
  prescribedById?: string
  prescribedByName?: string
  createdAt: Date
  updatedAt: Date
}

const medicationSchema = new Schema<MedicationDoc>(
  {
    _id: uuidId,
    patientId: { type: String, required: true, index: true },
    appointmentId: { type: String, index: true },
    name: { type: String, required: true, maxlength: 120 },
    dose: { type: String, maxlength: 120 },
    frequency: { type: String, maxlength: 120 },
    instructions: { type: String, maxlength: 2000 },
    startDate: { type: Date, required: true },
    endDate: { type: Date },
    stoppedOn: { type: Date },
    prescribedById: { type: String },
    prescribedByName: { type: String, maxlength: 160 },
  },
  { timestamps: true, versionKey: false },
)

export const Medication = model<MedicationDoc>('Medication', medicationSchema, 'medications')

export type VaccineIntervalUnit = 'DAYS' | 'WEEKS' | 'MONTHS' | 'YEARS'

/** A vaccine the clinic uses, set up on the Treatment plans page. */
export interface VaccineTypeDoc {
  _id: string
  name: string
  /** Lower-case name, so the same vaccine can't be added twice. */
  nameKey: string
  /** Needs a booster / re-application. */
  repeats: boolean
  intervalValue?: number
  intervalUnit?: VaccineIntervalUnit
  createdAt: Date
  updatedAt: Date
}

const vaccineTypeSchema = new Schema<VaccineTypeDoc>(
  {
    _id: uuidId,
    name: { type: String, required: true, maxlength: 120 },
    nameKey: { type: String, required: true, unique: true },
    repeats: { type: Boolean, required: true, default: false },
    intervalValue: { type: Number, min: 1, max: 999 },
    intervalUnit: { type: String, enum: ['DAYS', 'WEEKS', 'MONTHS', 'YEARS'] },
  },
  { timestamps: true, versionKey: false },
)

export const VaccineType = model<VaccineTypeDoc>('VaccineType', vaccineTypeSchema, 'vaccine_types')

/** A vaccine given to a patient. */
export interface VaccinationDoc {
  _id: string
  patientId: string
  /** The visit it was given at, if any. */
  appointmentId?: string
  /** The clinic's vaccine it was chosen from, if any (the name is kept either way). */
  vaccineTypeId?: string
  name: string
  /** Calendar dates, stored as UTC midnight. */
  givenOn: Date
  /** When the next dose is due; none if it doesn't need repeating. */
  nextDueOn?: Date
  notes?: string
  givenById?: string
  givenByName?: string
  createdAt: Date
  updatedAt: Date
}

const vaccinationSchema = new Schema<VaccinationDoc>(
  {
    _id: uuidId,
    patientId: { type: String, required: true, index: true },
    appointmentId: { type: String, index: true },
    vaccineTypeId: { type: String },
    name: { type: String, required: true, maxlength: 120 },
    givenOn: { type: Date, required: true },
    nextDueOn: { type: Date, index: true },
    notes: { type: String, maxlength: 2000 },
    givenById: { type: String },
    givenByName: { type: String, maxlength: 160 },
  },
  { timestamps: true, versionKey: false },
)

export const Vaccination = model<VaccinationDoc>('Vaccination', vaccinationSchema, 'vaccinations')

/** Rehab baseline exam, semen evaluation, embryo evaluation. */
export type EvaluationKind = 'REHAB_BASELINE' | 'SEMEN' | 'EMBRYO'
export type EvaluationStatus = 'DRAFT' | 'COMPLETED'

/**
 * A clinical evaluation form, e.g. the rehabilitation baseline examination.
 * The answers are kept as one document (`data`) shaped by the web app, so the
 * form can grow without database changes.
 */
export interface EvaluationDoc {
  _id: string
  patientId: string
  kind: EvaluationKind
  status: EvaluationStatus
  /** Calendar date of the examination, stored as UTC midnight. */
  examinedOn: Date
  vetId?: string
  vetName?: string
  data: Record<string, unknown>
  /** The rehab sessions booked from this evaluation (scheduling-service series). */
  seriesId?: string
  createdById?: string
  createdByName?: string
  createdAt: Date
  updatedAt: Date
}

const evaluationSchema = new Schema<EvaluationDoc>(
  {
    _id: uuidId,
    patientId: { type: String, required: true, index: true },
    kind: { type: String, required: true, enum: ['REHAB_BASELINE', 'SEMEN', 'EMBRYO'] },
    status: { type: String, required: true, enum: ['DRAFT', 'COMPLETED'], default: 'DRAFT' },
    examinedOn: { type: Date, required: true },
    vetId: { type: String },
    vetName: { type: String, maxlength: 160 },
    data: { type: Schema.Types.Mixed, required: true, default: {} },
    seriesId: { type: String },
    createdById: { type: String },
    createdByName: { type: String, maxlength: 160 },
  },
  { timestamps: true, versionKey: false, minimize: false },
)

export const Evaluation = model<EvaluationDoc>('Evaluation', evaluationSchema, 'evaluations')

export function serializeOwner(owner: OwnerDoc) {
  return {
    id: owner._id,
    firstName: owner.firstName,
    lastName: owner.lastName,
    email: owner.email ?? null,
    phone: owner.phone,
    address: owner.address ?? null,
    farm: owner.farm ?? null,
    createdAt: owner.createdAt,
    updatedAt: owner.updatedAt,
  }
}

export function serializePatient(patient: PatientDoc) {
  return {
    id: patient._id,
    ownerId: patient.ownerId,
    name: patient.name,
    species: patient.species,
    breed: patient.breed ?? null,
    sex: patient.sex,
    isNeutered: patient.isNeutered,
    dateOfBirth: patient.dateOfBirth ?? null,
    color: patient.color ?? null,
    weightKg: patient.weightKg ?? null,
    microchip: patient.microchip ?? null,
    responsibleVetId: patient.responsibleVetId ?? null,
    photoAttachmentId: patient.photoAttachmentId ?? null,
    /** Served through the gateway like any other file (the browser adds /api). */
    photoUrl: patient.photoAttachmentId
      ? `/api/clinic/attachments/${patient.photoAttachmentId}/file`
      : null,
    createdAt: patient.createdAt,
    updatedAt: patient.updatedAt,
  }
}

export type SerializedPatient = ReturnType<typeof serializePatient>

// ---------- The clinic's medicines (a catalog, with doses per species) ----------

export const doseUnits = ['mg/kg', 'mcg/kg', 'ml/kg', 'IU/kg', 'g/kg', 'ml/100kg'] as const
export const concentrationUnits = ['mg/ml', 'mcg/ml', 'IU/ml', 'g/ml', 'mg/tablet', 'mg/g', '%'] as const
export const medicineRoutes = ['IV', 'IM', 'SC', 'PO', 'TOPICAL', 'INHALED', 'INTRA_ARTICULAR', 'OTHER'] as const

export type DoseUnit = (typeof doseUnits)[number]
export type ConcentrationUnit = (typeof concentrationUnits)[number]
export type MedicineRoute = (typeof medicineRoutes)[number]

/** How much to give one species, per body weight. */
export interface MedicineDose {
  species: Species
  /** For OTHER: which species (e.g. "Donkey"). */
  speciesName?: string
  /** The dose, or the low end of a range. */
  dose: number
  /** The high end of a range (e.g. 2.2–4.4 mg/kg). */
  doseMax?: number
  unit: DoseUnit
  route?: MedicineRoute
  /** e.g. "Every 12 h for 5 days". */
  frequency?: string
  notes?: string
}

export interface MedicineDoc {
  _id: string
  name: string
  /** Lower-case name, so the same medicine can't be added twice. */
  nameKey: string
  activeIngredient?: string
  /** Strength of the product, e.g. 50 mg/ml (used to work out ml to give). */
  concentration?: number
  concentrationUnit?: ConcentrationUnit
  /** Injectable, paste, tablets… */
  presentation?: string
  notes?: string
  doses: MedicineDose[]
  createdAt: Date
  updatedAt: Date
}

const medicineDoseSchema = new Schema<MedicineDose>(
  {
    species: { type: String, enum: species, required: true },
    speciesName: { type: String, maxlength: 60 },
    dose: { type: Number, required: true, min: 0 },
    doseMax: { type: Number, min: 0 },
    unit: { type: String, enum: doseUnits, required: true },
    route: { type: String, enum: medicineRoutes },
    frequency: { type: String, maxlength: 200 },
    notes: { type: String, maxlength: 1000 },
  },
  { _id: false },
)

const medicineSchema = new Schema<MedicineDoc>(
  {
    _id: uuidId,
    name: { type: String, required: true, maxlength: 120 },
    nameKey: { type: String, required: true, unique: true },
    activeIngredient: { type: String, maxlength: 120 },
    concentration: { type: Number, min: 0 },
    concentrationUnit: { type: String, enum: concentrationUnits },
    presentation: { type: String, maxlength: 120 },
    notes: { type: String, maxlength: 2000 },
    doses: { type: [medicineDoseSchema], default: [] },
  },
  { timestamps: true, versionKey: false },
)

export const Medicine = model<MedicineDoc>('Medicine', medicineSchema, 'medicines')

// ---------- Services the clinic charges for, and proformas (quotes) ----------

export interface ServiceItemDoc {
  _id: string
  name: string
  /** Lower-case name, so the same service can't be added twice. */
  nameKey: string
  description?: string
  /** Price in cents (US dollars), to avoid rounding errors. */
  priceCents: number
  /** e.g. "per visit", "per km", "per day". */
  unit?: string
  createdAt: Date
  updatedAt: Date
}

const serviceItemSchema = new Schema<ServiceItemDoc>(
  {
    _id: uuidId,
    name: { type: String, required: true, maxlength: 120 },
    nameKey: { type: String, required: true, unique: true },
    description: { type: String, maxlength: 500 },
    priceCents: { type: Number, required: true, min: 0 },
    unit: { type: String, maxlength: 40 },
  },
  { timestamps: true, versionKey: false },
)

export const ServiceItem = model<ServiceItemDoc>('ServiceItem', serviceItemSchema, 'services')

export interface ProformaLine {
  /** The service it came from, if any (name and price are kept either way). */
  serviceId?: string
  name: string
  description?: string
  quantity: number
  unitPriceCents: number
}

export interface ProformaDoc {
  _id: string
  /** 1, 2, 3… shown as PF-0001. */
  number: number
  /** Calendar date, stored as UTC midnight. */
  issuedOn: Date
  clientName: string
  ownerId?: string
  patientId?: string
  patientName?: string
  lines: ProformaLine[]
  discountPercent: number
  taxPercent: number
  notes?: string
  createdById: string
  createdByName?: string
  createdAt: Date
  updatedAt: Date
}

const proformaLineSchema = new Schema<ProformaLine>(
  {
    serviceId: { type: String },
    name: { type: String, required: true, maxlength: 120 },
    description: { type: String, maxlength: 500 },
    quantity: { type: Number, required: true, min: 0 },
    unitPriceCents: { type: Number, required: true, min: 0 },
  },
  { _id: false },
)

const proformaSchema = new Schema<ProformaDoc>(
  {
    _id: uuidId,
    number: { type: Number, required: true, unique: true },
    issuedOn: { type: Date, required: true },
    clientName: { type: String, required: true, maxlength: 160 },
    ownerId: { type: String },
    patientId: { type: String },
    patientName: { type: String, maxlength: 120 },
    lines: { type: [proformaLineSchema], default: [] },
    discountPercent: { type: Number, default: 0, min: 0, max: 100 },
    taxPercent: { type: Number, default: 0, min: 0, max: 100 },
    notes: { type: String, maxlength: 2000 },
    createdById: { type: String, required: true },
    createdByName: { type: String },
  },
  { timestamps: true, versionKey: false },
)

export const Proforma = model<ProformaDoc>('Proforma', proformaSchema, 'proformas')

/** Running numbers (e.g. the next proforma number). */
const counterSchema = new Schema<{ _id: string; seq: number }>(
  { _id: { type: String, required: true }, seq: { type: Number, required: true, default: 0 } },
  { versionKey: false },
)

export const Counter = model<{ _id: string; seq: number }>('Counter', counterSchema, 'counters')
