import { randomUUID } from 'node:crypto'
import type { FastifyPluginAsync } from 'fastify'
import { fetchPatient } from '../lib/clinic.js'
import { planSeries } from '../lib/series.js'
import { Appointment, serializeAppointment, type TreatmentDoc } from '../models/index.js'
import { validateFirstStart } from './treatments.js'

interface CustomStep {
  name: string
  description?: string
  /** Days after the first appointment (0 for the first). */
  dayOffset: number
  durationMinutes: number
}

interface CustomSeriesBody {
  /** Shown as the course name, e.g. "Rehabilitation". */
  name: string
  startsAt: string
  patientId?: string
  steps: CustomStep[]
  details?: string
  allowPast?: boolean
}

const bodySchema = {
  type: 'object',
  required: ['name', 'startsAt', 'steps'],
  additionalProperties: false,
  properties: {
    name: { type: 'string', minLength: 1, maxLength: 120 },
    startsAt: { type: 'string', format: 'date-time' },
    patientId: { type: 'string', minLength: 36, maxLength: 36 },
    details: { type: 'string', maxLength: 5000 },
    allowPast: { type: 'boolean' },
    steps: {
      type: 'array',
      minItems: 1,
      maxItems: 200,
      items: {
        type: 'object',
        required: ['name', 'dayOffset', 'durationMinutes'],
        additionalProperties: false,
        properties: {
          name: { type: 'string', minLength: 1, maxLength: 120 },
          description: { type: 'string', maxLength: 2000 },
          dayOffset: { type: 'integer', minimum: 0, maximum: 730 },
          durationMinutes: { type: 'integer', minimum: 5, maximum: 480 },
        },
      },
    },
  },
}

/** The steps as a one-off treatment plan, gaps in days between them. */
function toTreatment(body: CustomSeriesBody): TreatmentDoc {
  const steps = [...body.steps].sort((a, b) => a.dayOffset - b.dayOffset)
  return {
    _id: 'custom',
    name: body.name,
    steps: steps.map((step, index) => ({
      name: step.name,
      ...(step.description && { description: step.description }),
      gapValue: index === 0 ? 0 : step.dayOffset - steps[index - 1]!.dayOffset,
      gapUnit: 'DAYS' as const,
    })),
    createdAt: new Date(),
    updatedAt: new Date(),
  }
}

function checkSteps(body: CustomSeriesBody) {
  const offsets = body.steps.map((step) => step.dayOffset)
  if (!offsets.includes(0)) return 'The first session must be on the start date.'
  if (new Set(offsets).size !== offsets.length) return 'Two sessions are on the same day.'
  return null
}

/**
 * Courses built on the spot rather than from a saved treatment plan, such as
 * a rehabilitation programme: sessions on fixed days, each with its own
 * length. Closed days and clashes are handled as for treatment plans.
 */
export const customSeriesRoutes: FastifyPluginAsync = async (app) => {
  async function plan(body: CustomSeriesBody) {
    const treatment = toTreatment(body)
    const sorted = [...body.steps].sort((a, b) => a.dayOffset - b.dayOffset)
    const durations = sorted.map((step) => step.durationMinutes)
    const items = await planSeries(treatment, new Date(body.startsAt), durations[0]!, {
      allowPast: body.allowPast === true,
      fromFirst: true,
      stepDurations: durations,
    })
    return items.map((item, index) => ({ ...item, durationMinutes: durations[index]! }))
  }

  app.post<{ Body: CustomSeriesBody }>(
    '/series/preview',
    { schema: { body: bodySchema } },
    async (request, reply) => {
      const problem = checkSteps(request.body)
      if (problem) return reply.status(400).send({ message: problem })
      const first = [...request.body.steps].sort((a, b) => a.dayOffset - b.dayOffset)[0]!
      const startsAt = new Date(request.body.startsAt)
      const allowPast = request.body.allowPast === true
      if (!(await validateFirstStart(startsAt, first.durationMinutes, reply, allowPast))) return
      return { appointments: await plan(request.body) }
    },
  )

  app.post<{ Body: CustomSeriesBody }>(
    '/series/book',
    { schema: { body: { ...bodySchema, required: ['name', 'startsAt', 'steps', 'patientId'] } } },
    async (request, reply) => {
      const problem = checkSteps(request.body)
      if (problem) return reply.status(400).send({ message: problem })
      const first = [...request.body.steps].sort((a, b) => a.dayOffset - b.dayOffset)[0]!
      const startsAt = new Date(request.body.startsAt)
      const allowPast = request.body.allowPast === true
      if (!(await validateFirstStart(startsAt, first.durationMinutes, reply, allowPast))) return

      const lookup = await fetchPatient(request.body.patientId ?? '')
      if ('missing' in lookup) return reply.status(400).send({ message: 'Patient does not exist' })
      if ('failedStatus' in lookup) {
        request.log.error({ statusCode: lookup.failedStatus }, 'Unable to verify patient')
        return reply.status(502).send({ message: 'Unable to verify patient' })
      }
      const { patient } = lookup

      const items = await plan(request.body)
      const seriesId = randomUUID()
      const notes = request.body.details?.trim()
      const created = await Appointment.insertMany(
        items.map((item) => {
          const details = [item.description, item.stepNumber === 1 ? notes : undefined]
            .filter(Boolean)
            .join('\n\n')
          return {
            patientId: patient.id,
            patientName: patient.name,
            ownerId: patient.ownerId,
            title: `${request.body.name}: ${item.name}`.slice(0, 160),
            ...(details && { details }),
            startsAt: item.startsAt,
            durationMinutes: item.durationMinutes,
            category: 'TREATMENT' as const,
            treatmentName: request.body.name,
            seriesId,
            stepNumber: item.stepNumber,
            stepCount: items.length,
          }
        }),
      )
      return reply.status(201).send({
        seriesId,
        appointments: created
          .map((appointment) => serializeAppointment(appointment.toObject()))
          .sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime()),
      })
    },
  )
}
