import type { FastifyPluginAsync } from 'fastify'
import { isDuplicateKeyError, toUpdate } from '../lib/db.js'
import { requireRequester } from '../lib/requester.js'
import {
  Medicine,
  concentrationUnits,
  doseUnits,
  medicineRoutes,
  species,
  type MedicineDoc,
  type MedicineDose,
} from '../models/index.js'

const idSchema = { type: 'string', minLength: 36, maxLength: 36 }
// null first: with type coercion, null would otherwise be turned into 0 or "".
const nullable = (schema: object) => ({ anyOf: [{ type: 'null' }, schema] })
const text = (maxLength: number) => nullable({ type: 'string', maxLength })

const doseSchema = {
  type: 'object',
  required: ['species', 'dose', 'unit'],
  additionalProperties: false,
  properties: {
    species: { type: 'string', enum: species },
    speciesName: text(60),
    dose: { type: 'number', minimum: 0, maximum: 100_000 },
    doseMax: nullable({ type: 'number', minimum: 0, maximum: 100_000 }),
    unit: { type: 'string', enum: doseUnits },
    route: nullable({ type: 'string', enum: medicineRoutes }),
    frequency: text(200),
    notes: text(1000),
  },
}

const medicineProperties = {
  name: { type: 'string', minLength: 1, maxLength: 120 },
  activeIngredient: text(120),
  concentration: nullable({ type: 'number', minimum: 0, maximum: 1_000_000 }),
  concentrationUnit: nullable({ type: 'string', enum: concentrationUnits }),
  presentation: text(120),
  notes: text(2000),
  doses: { type: 'array', maxItems: 30, items: doseSchema },
}

type DoseBody = {
  [K in keyof MedicineDose]?: MedicineDose[K] | null
} & Pick<MedicineDose, 'species' | 'dose' | 'unit'>

interface MedicineBody {
  name?: string
  activeIngredient?: string | null
  concentration?: number | null
  concentrationUnit?: MedicineDoc['concentrationUnit'] | null
  presentation?: string | null
  notes?: string | null
  doses?: DoseBody[]
}

const clean = (value: string | null | undefined) => (value?.trim() ? value.trim() : undefined)

function cleanDoses(doses: DoseBody[]): { doses?: MedicineDose[]; problem?: string } {
  const result: MedicineDose[] = []
  for (const dose of doses) {
    if (dose.doseMax != null && dose.doseMax < dose.dose) {
      return { problem: 'The highest dose must not be lower than the lowest dose.' }
    }
    const item: MedicineDose = { species: dose.species, dose: dose.dose, unit: dose.unit }
    const speciesName = dose.species === 'OTHER' ? clean(dose.speciesName) : undefined
    if (speciesName) item.speciesName = speciesName
    if (dose.doseMax != null && dose.doseMax !== dose.dose) item.doseMax = dose.doseMax
    if (dose.route) item.route = dose.route
    const frequency = clean(dose.frequency)
    if (frequency) item.frequency = frequency
    const notes = clean(dose.notes)
    if (notes) item.notes = notes
    result.push(item)
  }
  return { doses: result }
}

function serialize(medicine: MedicineDoc) {
  return {
    id: medicine._id,
    name: medicine.name,
    activeIngredient: medicine.activeIngredient ?? null,
    concentration: medicine.concentration ?? null,
    concentrationUnit: medicine.concentrationUnit ?? null,
    presentation: medicine.presentation ?? null,
    notes: medicine.notes ?? null,
    doses: (medicine.doses ?? []).map((dose) => ({
      species: dose.species,
      speciesName: dose.speciesName ?? null,
      dose: dose.dose,
      doseMax: dose.doseMax ?? null,
      unit: dose.unit,
      route: dose.route ?? null,
      frequency: dose.frequency ?? null,
      notes: dose.notes ?? null,
    })),
    createdAt: medicine.createdAt,
    updatedAt: medicine.updatedAt,
  }
}

export const medicineRoutesPlugin: FastifyPluginAsync = async (app) => {
  app.get('/medicines', async (request, reply) => {
    if (!requireRequester(request, reply)) return
    const medicines = await Medicine.find().sort({ nameKey: 1 }).lean()
    return medicines.map(serialize)
  })

  app.post<{ Body: MedicineBody & { name: string } }>(
    '/medicines',
    {
      schema: {
        body: {
          type: 'object',
          required: ['name'],
          additionalProperties: false,
          properties: medicineProperties,
        },
      },
    },
    async (request, reply) => {
      if (!requireRequester(request, reply, 'editRecords')) return
      const body = request.body
      const { doses, problem } = cleanDoses(body.doses ?? [])
      if (problem) return reply.status(400).send({ message: problem })
      const name = body.name.trim()
      if (!name) return reply.status(400).send({ message: 'Enter the medicine’s name.' })
      const values: Partial<MedicineDoc> = { name, nameKey: name.toLowerCase(), doses: doses ?? [] }
      for (const key of ['activeIngredient', 'presentation', 'notes'] as const) {
        const value = clean(body[key])
        if (value) values[key] = value
      }
      if (body.concentration != null && body.concentrationUnit) {
        values.concentration = body.concentration
        values.concentrationUnit = body.concentrationUnit
      }
      try {
        const medicine = await Medicine.create(values)
        return reply.status(201).send(serialize(medicine.toObject()))
      } catch (error) {
        if (isDuplicateKeyError(error)) {
          return reply.status(409).send({ message: `"${name}" is already in the medicines list.` })
        }
        throw error
      }
    },
  )

  app.patch<{ Params: { medicineId: string }; Body: MedicineBody }>(
    '/medicines/:medicineId',
    {
      schema: {
        params: { type: 'object', properties: { medicineId: idSchema } },
        body: {
          type: 'object',
          minProperties: 1,
          additionalProperties: false,
          properties: medicineProperties,
        },
      },
    },
    async (request, reply) => {
      if (!requireRequester(request, reply, 'editRecords')) return
      const body = request.body
      const changes: Record<string, unknown> = {}
      if (body.name !== undefined) {
        const name = body.name.trim()
        if (!name) return reply.status(400).send({ message: 'Enter the medicine’s name.' })
        changes.name = name
        changes.nameKey = name.toLowerCase()
      }
      for (const key of ['activeIngredient', 'presentation', 'notes'] as const) {
        if (body[key] !== undefined) changes[key] = clean(body[key]) ?? null
      }
      if (body.concentration !== undefined || body.concentrationUnit !== undefined) {
        const both = body.concentration != null && body.concentrationUnit
        changes.concentration = both ? body.concentration : null
        changes.concentrationUnit = both ? body.concentrationUnit : null
      }
      if (body.doses !== undefined) {
        const { doses, problem } = cleanDoses(body.doses)
        if (problem) return reply.status(400).send({ message: problem })
        changes.doses = doses
      }
      try {
        const medicine = await Medicine.findByIdAndUpdate(request.params.medicineId, toUpdate(changes), {
          new: true,
          runValidators: true,
        }).lean()
        if (!medicine) return reply.status(404).send({ message: 'Medicine not found' })
        return serialize(medicine)
      } catch (error) {
        if (isDuplicateKeyError(error)) {
          return reply.status(409).send({ message: `"${body.name?.trim()}" is already in the medicines list.` })
        }
        throw error
      }
    },
  )

  app.delete<{ Params: { medicineId: string } }>(
    '/medicines/:medicineId',
    { schema: { params: { type: 'object', properties: { medicineId: idSchema } } } },
    async (request, reply) => {
      if (!requireRequester(request, reply, 'editRecords')) return
      const deleted = await Medicine.findByIdAndDelete(request.params.medicineId).lean()
      if (!deleted) return reply.status(404).send({ message: 'Medicine not found' })
      return reply.status(204).send()
    },
  )
}
