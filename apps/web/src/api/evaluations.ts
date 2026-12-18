import { jsonRequest, request } from './http'
import type { Appointment } from '../types/schedule'
import type { RehabData } from '../lib/rehabEvaluation'

export type EvaluationStatus = 'DRAFT' | 'COMPLETED'

/** Rehab baseline exam, semen evaluation, embryo evaluation. */
export type EvaluationKind = 'REHAB_BASELINE' | 'SEMEN' | 'EMBRYO'

export interface EvaluationSummary {
  id: string
  patientId: string
  patientName?: string
  kind: EvaluationKind
  status: EvaluationStatus
  /** "YYYY-MM-DD" */
  examinedOn: string
  vetId: string | null
  vetName: string | null
  /** The rehab sessions booked from it. */
  seriesId: string | null
  createdByName: string | null
  createdAt: string
  updatedAt: string
}

export interface Evaluation extends EvaluationSummary {
  /** The answers; their shape depends on the kind. */
  data: Partial<RehabData> & Record<string, unknown>
}

export interface EvaluationInput {
  status?: EvaluationStatus
  examinedOn?: string
  vetId?: string | null
  vetName?: string | null
  data?: object
  seriesId?: string | null
}

const clinicApiBase = '/api/clinic'
const scheduleApiBase = '/api/schedule'

const clinic = <T>(path: string, init?: RequestInit) => request<T>(`${clinicApiBase}${path}`, init)

/** Recent evaluations across the clinic, newest first. */
export function getEvaluations(): Promise<EvaluationSummary[]> {
  return clinic<EvaluationSummary[]>('/evaluations')
}

export function getPatientEvaluations(patientId: string): Promise<EvaluationSummary[]> {
  return clinic<EvaluationSummary[]>(`/patients/${patientId}/evaluations`)
}

export function getEvaluation(evaluationId: string): Promise<Evaluation> {
  return clinic<Evaluation>(`/evaluations/${evaluationId}`)
}

export function createEvaluation(
  patientId: string,
  input: EvaluationInput,
  kind: EvaluationKind = 'REHAB_BASELINE',
): Promise<Evaluation> {
  return clinic<Evaluation>(`/patients/${patientId}/evaluations`, jsonRequest('POST', { kind, ...input }))
}

export function updateEvaluation(evaluationId: string, input: EvaluationInput): Promise<Evaluation> {
  return clinic<Evaluation>(`/evaluations/${evaluationId}`, jsonRequest('PATCH', input))
}

export function deleteEvaluation(evaluationId: string): Promise<void> {
  return clinic<void>(`/evaluations/${evaluationId}`, { method: 'DELETE' })
}

export interface SeriesStepInput {
  name: string
  description?: string
  /** Days after the first session. */
  dayOffset: number
  durationMinutes: number
}

export interface PlannedSeriesAppointment {
  stepNumber: number
  name: string
  description: string | null
  startsAt: string
  plannedFor: string
  movedBecause: 'weekend' | 'closed' | 'clash' | null
  durationMinutes: number
}

interface SeriesInput {
  name: string
  startsAt: string
  steps: SeriesStepInput[]
  patientId?: string
  details?: string
}

const schedule = <T>(path: string, init?: RequestInit) =>
  request<T>(`${scheduleApiBase}${path}`, init)

/** The dates a custom course (e.g. rehab sessions) would get. */
export function previewSeries(input: SeriesInput): Promise<{ appointments: PlannedSeriesAppointment[] }> {
  return schedule('/series/preview', jsonRequest('POST', input))
}

export function bookSeries(
  input: SeriesInput & { patientId: string },
): Promise<{ seriesId: string; appointments: Appointment[] }> {
  return schedule('/series/book', jsonRequest('POST', input))
}
