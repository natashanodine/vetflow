import type { FastifyPluginAsync } from 'fastify'
import { clinicToday, dateFromKey, keyFromDate } from '../lib/clinicDate.js'
import { toUpdate } from '../lib/db.js'
import { patientExists } from '../lib/patients.js'
import { requireRequester } from '../lib/requester.js'
import { Evaluation, Patient, type EvaluationDoc, type EvaluationKind } from '../models/index.js'

/** The answers are one JSON document; keep it to a sensible size. */
const MAX_DATA_BYTES = 200_000

const idSchema = { type: 'string', minLength: 36, maxLength: 36 }
const date = { type: 'string', format: 'date' }

interface EvaluationBody {
  kind?: EvaluationKind
  status?: 'DRAFT' | 'COMPLETED'
  examinedOn?: string
  vetId?: string | null
  vetName?: string | null
  data?: Record<string, unknown>
  seriesId?: string | null
}

const properties = {
  kind: { type: 'string', enum: ['REHAB_BASELINE', 'SEMEN', 'EMBRYO'] },
  status: { type: 'string', enum: ['DRAFT', 'COMPLETED'] },
  examinedOn: date,
  vetId: { anyOf: [idSchema, { type: 'null' }] },
  vetName: { anyOf: [{ type: 'string', maxLength: 160 }, { type: 'null' }] },
  data: { type: 'object' },
  seriesId: { anyOf: [idSchema, { type: 'null' }] },
}

function serialize(evaluation: EvaluationDoc, patientName?: string) {
  return {
    id: evaluation._id,
    patientId: evaluation.patientId,
    ...(patientName !== undefined && { patientName }),
    kind: evaluation.kind,
    status: evaluation.status,
    examinedOn: keyFromDate(evaluation.examinedOn),
    vetId: evaluation.vetId ?? null,
    vetName: evaluation.vetName ?? null,
    data: evaluation.data ?? {},
    seriesId: evaluation.seriesId ?? null,
    createdByName: evaluation.createdByName ?? null,
    createdAt: evaluation.createdAt,
    updatedAt: evaluation.updatedAt,
  }
}

/** Without the answers: for lists. */
function summary(evaluation: EvaluationDoc, patientName?: string) {
  const { data: _data, ...rest } = serialize(evaluation, patientName)
  return rest
}

function dataProblem(data: unknown) {
  if (data === undefined) return null
  if (JSON.stringify(data).length > MAX_DATA_BYTES) return 'The evaluation is too large to save.'
  return null
}

export const evaluationRoutes: FastifyPluginAsync = async (app) => {
  /** Recent evaluations across the clinic (newest first), without their answers. */
  app.get<{ Querystring: { limit?: number } }>(
    '/evaluations',
    {
      schema: {
        querystring: {
          type: 'object',
          properties: { limit: { type: 'integer', minimum: 1, maximum: 200 } },
        },
      },
    },
    async (request, reply) => {
      if (!requireRequester(request, reply)) return
      const evaluations = await Evaluation.find({}, { data: 0 })
        .sort({ examinedOn: -1, updatedAt: -1 })
        .limit(request.query.limit ?? 50)
        .lean()
      const patients = await Patient.find(
        { _id: { $in: [...new Set(evaluations.map((item) => item.patientId))] } },
        { name: 1 },
      ).lean()
      const names = new Map(patients.map((patient) => [patient._id, patient.name]))
      return evaluations.map((item) =>
        summary({ ...item, data: {} }, names.get(item.patientId) ?? 'Unknown patient'),
      )
    },
  )

  app.get<{ Params: { patientId: string } }>(
    '/patients/:patientId/evaluations',
    { schema: { params: { type: 'object', properties: { patientId: idSchema } } } },
    async (request, reply) => {
      if (!requireRequester(request, reply)) return
      const { patientId } = request.params
      if (!(await patientExists(patientId))) {
        return reply.status(404).send({ message: 'Patient not found' })
      }
      const evaluations = await Evaluation.find({ patientId }, { data: 0 })
        .sort({ examinedOn: -1, updatedAt: -1 })
        .lean()
      return evaluations.map((item) => summary({ ...item, data: {} }))
    },
  )

  app.get<{ Params: { evaluationId: string } }>(
    '/evaluations/:evaluationId',
    { schema: { params: { type: 'object', properties: { evaluationId: idSchema } } } },
    async (request, reply) => {
      if (!requireRequester(request, reply)) return
      const evaluation = await Evaluation.findById(request.params.evaluationId).lean()
      if (!evaluation) return reply.status(404).send({ message: 'Evaluation not found' })
      const patient = await Patient.findById(evaluation.patientId, { name: 1 }).lean()
      return serialize(evaluation, patient?.name ?? 'Unknown patient')
    },
  )

  app.post<{ Params: { patientId: string }; Body: EvaluationBody & { kind: EvaluationKind } }>(
    '/patients/:patientId/evaluations',
    {
      bodyLimit: 1_048_576,
      schema: {
        params: { type: 'object', properties: { patientId: idSchema } },
        body: { type: 'object', required: ['kind'], additionalProperties: false, properties },
      },
    },
    async (request, reply) => {
      const requester = requireRequester(request, reply, 'editRecords')
      if (!requester) return
      const { patientId } = request.params
      if (!(await patientExists(patientId))) {
        return reply.status(404).send({ message: 'Patient not found' })
      }
      const body = request.body
      const problem = dataProblem(body.data)
      if (problem) return reply.status(400).send({ message: problem })
      const evaluation = await Evaluation.create({
        patientId,
        kind: body.kind,
        status: body.status ?? 'DRAFT',
        examinedOn: dateFromKey(body.examinedOn ?? clinicToday()),
        ...(body.vetId && { vetId: body.vetId }),
        ...(body.vetName && { vetName: body.vetName }),
        data: body.data ?? {},
        ...(body.seriesId && { seriesId: body.seriesId }),
        createdById: requester.userId,
        ...(requester.name && { createdByName: requester.name }),
      })
      return reply.status(201).send(serialize(evaluation.toObject()))
    },
  )

  app.patch<{ Params: { evaluationId: string }; Body: EvaluationBody }>(
    '/evaluations/:evaluationId',
    {
      bodyLimit: 1_048_576,
      schema: {
        params: { type: 'object', properties: { evaluationId: idSchema } },
        body: { type: 'object', minProperties: 1, additionalProperties: false, properties },
      },
    },
    async (request, reply) => {
      if (!requireRequester(request, reply, 'editRecords')) return
      const body = request.body
      const problem = dataProblem(body.data)
      if (problem) return reply.status(400).send({ message: problem })
      const evaluation = await Evaluation.findByIdAndUpdate(
        request.params.evaluationId,
        toUpdate({
          status: body.status,
          examinedOn: body.examinedOn ? dateFromKey(body.examinedOn) : undefined,
          vetId: body.vetId,
          vetName: body.vetName,
          data: body.data,
          seriesId: body.seriesId,
        }),
        { new: true },
      ).lean()
      if (!evaluation) return reply.status(404).send({ message: 'Evaluation not found' })
      return serialize(evaluation)
    },
  )

  app.delete<{ Params: { evaluationId: string } }>(
    '/evaluations/:evaluationId',
    async (request, reply) => {
      if (!requireRequester(request, reply, 'editRecords')) return
      const { deletedCount } = await Evaluation.deleteOne({ _id: request.params.evaluationId })
      if (deletedCount === 0) return reply.status(404).send({ message: 'Evaluation not found' })
      return reply.status(204).send()
    },
  )
}
