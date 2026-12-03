import type { FastifyPluginAsync } from 'fastify'
import { clinicToday, dateFromKey, keyFromDate } from '../lib/clinicDate.js'
import { isDuplicateKeyError, toUpdate, withoutEmpty } from '../lib/db.js'
import { patientExists } from '../lib/patients.js'
import { requireRequester } from '../lib/requester.js'
import { getAppointment } from '../lib/services.js'
import {
  Patient,
  Vaccination,
  VaccineType,
  type VaccinationDoc,
  type VaccineIntervalUnit,
  type VaccineTypeDoc,
} from '../models/index.js'

/** "Coming up" warnings start this many days before a dose is due. */
export const DUE_SOON_DAYS = 30

const idSchema = { type: 'string', minLength: 36, maxLength: 36 }
const date = { type: 'string', format: 'date' }
const unitSchema = { type: 'string', enum: ['DAYS', 'WEEKS', 'MONTHS', 'YEARS'] }
const nullable = (schema: object) => ({ anyOf: [schema, { type: 'null' }] })

interface VaccineTypeBody {
  name?: string
  repeats?: boolean
  intervalValue?: number | null
  intervalUnit?: VaccineIntervalUnit | null
}

interface VaccinationBody {
  name?: string
  vaccineTypeId?: string | null
  givenOn?: string
  nextDueOn?: string | null
  notes?: string | null
  appointmentId?: string | null
}

const vaccineTypeProperties = {
  name: { type: 'string', minLength: 1, maxLength: 120 },
  repeats: { type: 'boolean' },
  intervalValue: nullable({ type: 'integer', minimum: 1, maximum: 999 }),
  intervalUnit: nullable(unitSchema),
}

const vaccinationProperties = {
  name: { type: 'string', minLength: 1, maxLength: 120 },
  vaccineTypeId: nullable(idSchema),
  givenOn: date,
  nextDueOn: nullable(date),
  notes: nullable({ type: 'string', maxLength: 2000 }),
  appointmentId: nullable(idSchema),
}

/** A date plus an interval, e.g. 2026-01-31 + 1 month = 2026-02-28. */
export function addInterval(dateKey: string, value: number, unit: VaccineIntervalUnit) {
  const [year, month, day] = dateKey.split('-').map(Number) as [number, number, number]
  if (unit === 'DAYS' || unit === 'WEEKS') {
    const days = unit === 'DAYS' ? value : value * 7
    return keyFromDate(new Date(Date.UTC(year, month - 1, day + days)))
  }
  const months = unit === 'MONTHS' ? value : value * 12
  const target = new Date(Date.UTC(year, month - 1 + months, 1))
  const lastDay = new Date(
    Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0),
  ).getUTCDate()
  target.setUTCDate(Math.min(day, lastDay))
  return keyFromDate(target)
}

function serializeType(vaccine: VaccineTypeDoc) {
  return {
    id: vaccine._id,
    name: vaccine.name,
    repeats: vaccine.repeats,
    intervalValue: vaccine.repeats ? (vaccine.intervalValue ?? null) : null,
    intervalUnit: vaccine.repeats ? (vaccine.intervalUnit ?? null) : null,
  }
}

function serializeVaccination(vaccination: VaccinationDoc) {
  return {
    id: vaccination._id,
    patientId: vaccination.patientId,
    appointmentId: vaccination.appointmentId ?? null,
    vaccineTypeId: vaccination.vaccineTypeId ?? null,
    name: vaccination.name,
    givenOn: keyFromDate(vaccination.givenOn),
    nextDueOn: vaccination.nextDueOn ? keyFromDate(vaccination.nextDueOn) : null,
    notes: vaccination.notes ?? null,
    givenByName: vaccination.givenByName ?? null,
    createdAt: vaccination.createdAt,
  }
}

/**
 * For each vaccine (by name) only the latest dose counts: a later dose
 * replaces the reminder of the one before.
 */
export function dueStatus(vaccinations: VaccinationDoc[], today = clinicToday()) {
  const latest = new Map<string, VaccinationDoc>()
  for (const vaccination of vaccinations) {
    const key = vaccination.name.trim().toLowerCase()
    const current = latest.get(key)
    if (!current || vaccination.givenOn > current.givenOn) latest.set(key, vaccination)
  }
  const soonLimit = addInterval(today, DUE_SOON_DAYS, 'DAYS')
  const overdue: { name: string; nextDueOn: string }[] = []
  const dueSoon: { name: string; nextDueOn: string }[] = []
  for (const vaccination of latest.values()) {
    if (!vaccination.nextDueOn) continue
    const due = keyFromDate(vaccination.nextDueOn)
    if (due < today) overdue.push({ name: vaccination.name, nextDueOn: due })
    else if (due <= soonLimit) dueSoon.push({ name: vaccination.name, nextDueOn: due })
  }
  const byDate = (a: { nextDueOn: string }, b: { nextDueOn: string }) =>
    a.nextDueOn.localeCompare(b.nextDueOn)
  return { overdue: overdue.sort(byDate), dueSoon: dueSoon.sort(byDate) }
}

function checkInterval(
  body: { intervalValue?: number | null | undefined; intervalUnit?: string | null | undefined },
  repeats: boolean,
) {
  if (repeats && (!body.intervalValue || !body.intervalUnit)) {
    return 'Say how often it has to be repeated.'
  }
  return null
}

export const vaccineRoutes: FastifyPluginAsync = async (app) => {
  // ---- The clinic's vaccine list ----

  app.get('/vaccines', async (request, reply) => {
    if (!requireRequester(request, reply)) return
    const vaccines = await VaccineType.find().sort({ nameKey: 1 }).lean()
    return vaccines.map(serializeType)
  })

  app.post<{ Body: VaccineTypeBody & { name: string; repeats: boolean } }>(
    '/vaccines',
    {
      schema: {
        body: {
          type: 'object',
          required: ['name', 'repeats'],
          additionalProperties: false,
          properties: vaccineTypeProperties,
        },
      },
    },
    async (request, reply) => {
      if (!requireRequester(request, reply, 'editRecords')) return
      const body = request.body
      const problem = checkInterval(body, body.repeats)
      if (problem) return reply.status(400).send({ message: problem })
      const name = body.name.trim()
      try {
        const vaccine = await VaccineType.create(
          withoutEmpty({
            name,
            nameKey: name.toLowerCase(),
            repeats: body.repeats,
            intervalValue: body.repeats ? body.intervalValue : null,
            intervalUnit: body.repeats ? body.intervalUnit : null,
          }),
        )
        return reply.status(201).send(serializeType(vaccine.toObject()))
      } catch (error) {
        if (isDuplicateKeyError(error)) {
          return reply.status(409).send({ message: `"${name}" is already in the vaccine list.` })
        }
        throw error
      }
    },
  )

  app.patch<{ Params: { vaccineId: string }; Body: VaccineTypeBody }>(
    '/vaccines/:vaccineId',
    {
      schema: {
        params: { type: 'object', properties: { vaccineId: idSchema } },
        body: {
          type: 'object',
          minProperties: 1,
          additionalProperties: false,
          properties: vaccineTypeProperties,
        },
      },
    },
    async (request, reply) => {
      if (!requireRequester(request, reply, 'editRecords')) return
      const existing = await VaccineType.findById(request.params.vaccineId).lean()
      if (!existing) return reply.status(404).send({ message: 'Vaccine not found' })
      const body = request.body
      const repeats = body.repeats ?? existing.repeats
      const merged = {
        intervalValue: body.intervalValue === undefined ? existing.intervalValue : body.intervalValue,
        intervalUnit: body.intervalUnit === undefined ? existing.intervalUnit : body.intervalUnit,
      }
      const problem = checkInterval(merged, repeats)
      if (problem) return reply.status(400).send({ message: problem })
      const name = body.name?.trim()
      try {
        const vaccine = await VaccineType.findByIdAndUpdate(
          existing._id,
          toUpdate({
            name,
            nameKey: name?.toLowerCase(),
            repeats: body.repeats,
            intervalValue: repeats ? merged.intervalValue : null,
            intervalUnit: repeats ? merged.intervalUnit : null,
          }),
          { new: true, runValidators: true },
        ).lean()
        if (!vaccine) return reply.status(404).send({ message: 'Vaccine not found' })
        return serializeType(vaccine)
      } catch (error) {
        if (isDuplicateKeyError(error)) {
          return reply.status(409).send({ message: `"${name}" is already in the vaccine list.` })
        }
        throw error
      }
    },
  )

  /** Vaccinations already given keep their name and dates. */
  app.delete<{ Params: { vaccineId: string } }>('/vaccines/:vaccineId', async (request, reply) => {
    if (!requireRequester(request, reply, 'editRecords')) return
    const { deletedCount } = await VaccineType.deleteOne({ _id: request.params.vaccineId })
    if (deletedCount === 0) return reply.status(404).send({ message: 'Vaccine not found' })
    return reply.status(204).send()
  })

  // ---- Vaccinations given to patients ----

  app.get<{ Params: { patientId: string } }>(
    '/patients/:patientId/vaccinations',
    { schema: { params: { type: 'object', properties: { patientId: idSchema } } } },
    async (request, reply) => {
      if (!requireRequester(request, reply)) return
      const { patientId } = request.params
      if (!(await patientExists(patientId))) {
        return reply.status(404).send({ message: 'Patient not found' })
      }
      const vaccinations = await Vaccination.find({ patientId })
        .sort({ givenOn: -1, createdAt: -1 })
        .lean()
      return {
        vaccinations: vaccinations.map(serializeVaccination),
        ...dueStatus(vaccinations),
      }
    },
  )

  /** Patients with vaccines overdue or due within the next month. */
  app.get('/vaccinations/due', async (request, reply) => {
    if (!requireRequester(request, reply)) return
    const today = clinicToday()
    const soonLimit = dateFromKey(addInterval(today, DUE_SOON_DAYS, 'DAYS'))
    // Patients with any dose due by then; their full history decides what still counts.
    const patientIds = await Vaccination.distinct('patientId', { nextDueOn: { $lte: soonLimit } })
    if (patientIds.length === 0) return []
    const [vaccinations, patients] = await Promise.all([
      Vaccination.find({ patientId: { $in: patientIds } }).lean(),
      Patient.find({ _id: { $in: patientIds } }, { name: 1 }).lean(),
    ])
    const names = new Map(patients.map((patient) => [patient._id, patient.name]))
    const byPatient = new Map<string, VaccinationDoc[]>()
    for (const vaccination of vaccinations) {
      const list = byPatient.get(vaccination.patientId) ?? []
      list.push(vaccination)
      byPatient.set(vaccination.patientId, list)
    }
    return [...byPatient]
      .filter(([patientId]) => names.has(patientId))
      .map(([patientId, list]) => ({
        patientId,
        patientName: names.get(patientId)!,
        ...dueStatus(list, today),
      }))
      .filter((entry) => entry.overdue.length > 0 || entry.dueSoon.length > 0)
      .sort((a, b) => a.patientName.localeCompare(b.patientName))
  })

  app.post<{
    Params: { patientId: string }
    Body: VaccinationBody & { name: string; givenOn: string }
  }>(
    '/patients/:patientId/vaccinations',
    {
      schema: {
        params: { type: 'object', properties: { patientId: idSchema } },
        body: {
          type: 'object',
          required: ['name', 'givenOn'],
          additionalProperties: false,
          properties: vaccinationProperties,
        },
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
      if (body.givenOn > clinicToday()) {
        return reply.status(400).send({ message: 'The date given can’t be in the future.' })
      }

      let nextDueOn = body.nextDueOn
      if (body.vaccineTypeId) {
        const vaccine = await VaccineType.findById(body.vaccineTypeId).lean()
        if (!vaccine) return reply.status(400).send({ message: 'That vaccine is not in the list.' })
        // Not given: work it out from the vaccine's interval.
        if (nextDueOn === undefined && vaccine.repeats && vaccine.intervalValue && vaccine.intervalUnit) {
          nextDueOn = addInterval(body.givenOn, vaccine.intervalValue, vaccine.intervalUnit)
        }
      }
      if (nextDueOn && nextDueOn <= body.givenOn) {
        return reply.status(400).send({ message: 'The next dose must be after the date given.' })
      }
      if (body.appointmentId) {
        const appointment = await getAppointment(body.appointmentId)
        if (appointment?.patientId !== patientId) {
          return reply.status(400).send({ message: 'That appointment does not belong to this patient.' })
        }
      }

      const vaccination = await Vaccination.create(
        withoutEmpty({
          patientId,
          appointmentId: body.appointmentId ?? null,
          vaccineTypeId: body.vaccineTypeId ?? null,
          name: body.name.trim(),
          givenOn: dateFromKey(body.givenOn),
          nextDueOn: nextDueOn ? dateFromKey(nextDueOn) : null,
          notes: body.notes?.trim() || null,
          givenById: requester.userId,
          givenByName: requester.name || null,
        }),
      )
      return reply.status(201).send(serializeVaccination(vaccination.toObject()))
    },
  )

  app.patch<{ Params: { vaccinationId: string }; Body: VaccinationBody }>(
    '/vaccinations/:vaccinationId',
    {
      schema: {
        params: { type: 'object', properties: { vaccinationId: idSchema } },
        body: {
          type: 'object',
          minProperties: 1,
          additionalProperties: false,
          properties: {
            name: vaccinationProperties.name,
            givenOn: vaccinationProperties.givenOn,
            nextDueOn: vaccinationProperties.nextDueOn,
            notes: vaccinationProperties.notes,
          },
        },
      },
    },
    async (request, reply) => {
      if (!requireRequester(request, reply, 'editRecords')) return
      const existing = await Vaccination.findById(request.params.vaccinationId).lean()
      if (!existing) return reply.status(404).send({ message: 'Vaccination not found' })
      const body = request.body
      const givenOn = body.givenOn ?? keyFromDate(existing.givenOn)
      const nextDueOn =
        body.nextDueOn === undefined
          ? existing.nextDueOn && keyFromDate(existing.nextDueOn)
          : body.nextDueOn
      if (givenOn > clinicToday()) {
        return reply.status(400).send({ message: 'The date given can’t be in the future.' })
      }
      if (nextDueOn && nextDueOn <= givenOn) {
        return reply.status(400).send({ message: 'The next dose must be after the date given.' })
      }
      const vaccination = await Vaccination.findByIdAndUpdate(
        existing._id,
        toUpdate({
          name: body.name?.trim(),
          givenOn: body.givenOn ? dateFromKey(body.givenOn) : undefined,
          nextDueOn:
            body.nextDueOn === undefined ? undefined : body.nextDueOn ? dateFromKey(body.nextDueOn) : null,
          notes: body.notes === undefined ? undefined : body.notes?.trim() || null,
        }),
        { new: true, runValidators: true },
      ).lean()
      if (!vaccination) return reply.status(404).send({ message: 'Vaccination not found' })
      return serializeVaccination(vaccination)
    },
  )

  app.delete<{ Params: { vaccinationId: string } }>(
    '/vaccinations/:vaccinationId',
    async (request, reply) => {
      if (!requireRequester(request, reply, 'editRecords')) return
      const { deletedCount } = await Vaccination.deleteOne({ _id: request.params.vaccinationId })
      if (deletedCount === 0) return reply.status(404).send({ message: 'Vaccination not found' })
      return reply.status(204).send()
    },
  )
}
