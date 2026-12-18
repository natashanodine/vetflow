import { Schema, model } from 'mongoose'
import { uuidId } from '../lib/db.js'

export const categories = ['APPOINTMENT', 'TREATMENT', 'REPRODUCTION'] as const
export const statuses = ['SCHEDULED', 'COMPLETED', 'CANCELLED'] as const

export interface AppointmentDoc {
  _id: string
  patientId: string
  /** Copied from clinic-service so the agenda doesn't need a lookup. */
  patientName: string
  ownerId: string
  title: string
  details?: string
  startsAt: Date
  durationMinutes: number
  category: (typeof categories)[number]
  status: (typeof statuses)[number]
  /** Set when the appointment was booked as part of a treatment plan. */
  treatmentId?: string
  treatmentName?: string
  /** Shared by all appointments booked together for one treatment course. */
  seriesId?: string
  stepNumber?: number
  stepCount?: number
  createdAt: Date
  updatedAt: Date
}

const appointmentSchema = new Schema<AppointmentDoc>(
  {
    _id: uuidId,
    patientId: { type: String, required: true, index: true },
    patientName: { type: String, required: true, maxlength: 100 },
    ownerId: { type: String, required: true, index: true },
    title: { type: String, required: true, maxlength: 160 },
    details: { type: String, maxlength: 5000 },
    startsAt: { type: Date, required: true, index: true },
    durationMinutes: { type: Number, default: 30 },
    category: { type: String, enum: categories, default: 'APPOINTMENT' },
    status: { type: String, enum: statuses, default: 'SCHEDULED' },
    treatmentId: { type: String },
    treatmentName: { type: String, maxlength: 120 },
    seriesId: { type: String, index: true },
    stepNumber: { type: Number },
    stepCount: { type: Number },
  },
  { timestamps: true, versionKey: false },
)

export const Appointment = model<AppointmentDoc>(
  'Appointment',
  appointmentSchema,
  'appointments',
)

export function serializeAppointment(appointment: AppointmentDoc) {
  return {
    id: appointment._id,
    patientId: appointment.patientId,
    patientName: appointment.patientName,
    ownerId: appointment.ownerId,
    title: appointment.title,
    details: appointment.details ?? null,
    startsAt: appointment.startsAt,
    durationMinutes: appointment.durationMinutes,
    category: appointment.category,
    status: appointment.status,
    treatment: appointment.seriesId
      ? {
          id: appointment.treatmentId ?? null,
          name: appointment.treatmentName ?? '',
          seriesId: appointment.seriesId,
          stepNumber: appointment.stepNumber ?? 1,
          stepCount: appointment.stepCount ?? 1,
        }
      : null,
    createdAt: appointment.createdAt,
    updatedAt: appointment.updatedAt,
  }
}

export const intervalUnits = ['DAYS', 'WEEKS'] as const

export type IntervalUnit = (typeof intervalUnits)[number]

export interface TreatmentStep {
  name: string
  description?: string
  /**
   * How long after the previous appointment this one is, e.g. 2 WEEKS.
   * Not used for the first appointment, which is the start date chosen when
   * booking.
   */
  gapValue?: number
  gapUnit?: IntervalUnit
}

/** A reusable treatment plan: a named series of appointments. */
export interface TreatmentDoc {
  _id: string
  name: string
  description?: string
  /** Older plans: one interval for every gap (used when a step has none). */
  intervalValue?: number
  intervalUnit?: IntervalUnit
  /** One entry per appointment, in order. */
  steps: TreatmentStep[]
  /**
   * Keep the exact number of days between appointments, booking on weekends
   * and closed days if needed, instead of moving them to the nearest open day.
   */
  exactDays?: boolean
  createdAt: Date
  updatedAt: Date
}

const treatmentSchema = new Schema<TreatmentDoc>(
  {
    _id: uuidId,
    name: { type: String, required: true, maxlength: 120 },
    description: { type: String, maxlength: 2000 },
    intervalValue: { type: Number, min: 1, max: 365 },
    intervalUnit: { type: String, enum: intervalUnits },
    steps: {
      type: [
        new Schema<TreatmentStep>(
          {
            name: { type: String, required: true, maxlength: 120 },
            description: { type: String, maxlength: 2000 },
            gapValue: { type: Number, min: 1, max: 365 },
            gapUnit: { type: String, enum: intervalUnits },
          },
          { _id: false },
        ),
      ],
      validate: (steps: TreatmentStep[]) => steps.length >= 1 && steps.length <= 52,
    },
    exactDays: { type: Boolean, default: false },
  },
  { timestamps: true, versionKey: false },
)

export const Treatment = model<TreatmentDoc>('Treatment', treatmentSchema, 'treatments')

/** A step's gap after the previous appointment (null for the first). */
export function stepGap(treatment: TreatmentDoc, index: number) {
  if (index === 0) return null
  const step = treatment.steps[index]
  return {
    value: step?.gapValue ?? treatment.intervalValue ?? 1,
    unit: step?.gapUnit ?? treatment.intervalUnit ?? 'WEEKS',
  }
}

export function serializeTreatment(treatment: TreatmentDoc) {
  return {
    id: treatment._id,
    name: treatment.name,
    description: treatment.description ?? null,
    exactDays: treatment.exactDays === true,
    steps: treatment.steps.map((step, index) => {
      const gap = stepGap(treatment, index)
      return {
        name: step.name,
        description: step.description ?? null,
        gapValue: gap?.value ?? null,
        gapUnit: gap?.unit ?? null,
      }
    }),
    createdAt: treatment.createdAt,
    updatedAt: treatment.updatedAt,
  }
}

/** A date the clinic is closed (holiday etc.), as "YYYY-MM-DD" in clinic time. */
export interface ClosedDayDoc {
  _id: string
  reason?: string
  createdAt: Date
}

const closedDaySchema = new Schema<ClosedDayDoc>(
  {
    _id: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    reason: { type: String, maxlength: 120 },
  },
  { timestamps: { createdAt: true, updatedAt: false }, versionKey: false },
)

export const ClosedDay = model<ClosedDayDoc>('ClosedDay', closedDaySchema, 'closed_days')

export function serializeClosedDay(closedDay: ClosedDayDoc) {
  return { date: closedDay._id, reason: closedDay.reason ?? null }
}

/** The clinic's weekly opening hours (one document, _id 1). */
export interface ClinicHoursDoc {
  _id: number
  days: { weekday: number; open: boolean; opensAt: number; closesAt: number }[]
  updatedAt: Date
}

const clinicHoursSchema = new Schema<ClinicHoursDoc>(
  {
    _id: { type: Number, default: 1 },
    days: [
      new Schema(
        {
          weekday: { type: Number, required: true, min: 0, max: 6 },
          open: { type: Boolean, required: true },
          opensAt: { type: Number, required: true, min: 0, max: 1440 },
          closesAt: { type: Number, required: true, min: 0, max: 1440 },
        },
        { _id: false },
      ),
    ],
  },
  { timestamps: { createdAt: false, updatedAt: true }, versionKey: false },
)

export const ClinicHours = model<ClinicHoursDoc>('ClinicHours', clinicHoursSchema, 'clinic_hours')
