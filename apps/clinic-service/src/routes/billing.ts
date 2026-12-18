import type { FastifyPluginAsync } from 'fastify'
import { clinicToday, dateFromKey, keyFromDate } from '../lib/clinicDate.js'
import { isDuplicateKeyError, toUpdate } from '../lib/db.js'
import { requireRequester } from '../lib/requester.js'
import {
  Counter,
  Proforma,
  ServiceItem,
  type ProformaDoc,
  type ProformaLine,
  type ServiceItemDoc,
} from '../models/index.js'

const idSchema = { type: 'string', minLength: 36, maxLength: 36 }
// null first: with type coercion, null would otherwise be turned into 0 or "".
const nullable = (schema: object) => ({ anyOf: [{ type: 'null' }, schema] })
const text = (maxLength: number) => nullable({ type: 'string', maxLength })
const money = { type: 'number', minimum: 0, maximum: 1_000_000 }

const toCents = (amount: number) => Math.round(amount * 100)
const clean = (value: string | null | undefined) => (value?.trim() ? value.trim() : undefined)

// ---------- Services ----------

const serviceProperties = {
  name: { type: 'string', minLength: 1, maxLength: 120 },
  description: text(500),
  price: money,
  unit: text(40),
}

interface ServiceBody {
  name?: string
  description?: string | null
  price?: number
  unit?: string | null
}

function serializeService(service: ServiceItemDoc) {
  return {
    id: service._id,
    name: service.name,
    description: service.description ?? null,
    price: service.priceCents / 100,
    unit: service.unit ?? null,
  }
}

// ---------- Proformas ----------

/** Totals in cents: discount comes off the subtotal, tax is added after. */
export function proformaTotals(proforma: Pick<ProformaDoc, 'lines' | 'discountPercent' | 'taxPercent'>) {
  const subtotal = proforma.lines.reduce(
    (sum, line) => sum + Math.round(line.quantity * line.unitPriceCents),
    0,
  )
  const discount = Math.round((subtotal * (proforma.discountPercent ?? 0)) / 100)
  const tax = Math.round(((subtotal - discount) * (proforma.taxPercent ?? 0)) / 100)
  return { subtotal, discount, tax, total: subtotal - discount + tax }
}

const lineSchema = {
  type: 'object',
  required: ['name', 'quantity', 'unitPrice'],
  additionalProperties: false,
  properties: {
    serviceId: nullable(idSchema),
    name: { type: 'string', minLength: 1, maxLength: 120 },
    description: text(500),
    quantity: { type: 'number', exclusiveMinimum: 0, maximum: 100_000 },
    unitPrice: money,
  },
}

interface ProformaBody {
  issuedOn?: string
  clientName: string
  ownerId?: string | null
  patientId?: string | null
  patientName?: string | null
  lines: { serviceId?: string | null; name: string; description?: string | null; quantity: number; unitPrice: number }[]
  discountPercent?: number
  taxPercent?: number
  notes?: string | null
}

function serializeProforma(proforma: ProformaDoc) {
  const totals = proformaTotals(proforma)
  return {
    id: proforma._id,
    number: proforma.number,
    code: `PF-${String(proforma.number).padStart(4, '0')}`,
    issuedOn: keyFromDate(proforma.issuedOn),
    clientName: proforma.clientName,
    ownerId: proforma.ownerId ?? null,
    patientId: proforma.patientId ?? null,
    patientName: proforma.patientName ?? null,
    lines: proforma.lines.map((line) => ({
      serviceId: line.serviceId ?? null,
      name: line.name,
      description: line.description ?? null,
      quantity: line.quantity,
      unitPrice: line.unitPriceCents / 100,
      total: Math.round(line.quantity * line.unitPriceCents) / 100,
    })),
    discountPercent: proforma.discountPercent ?? 0,
    taxPercent: proforma.taxPercent ?? 0,
    subtotal: totals.subtotal / 100,
    discount: totals.discount / 100,
    tax: totals.tax / 100,
    total: totals.total / 100,
    notes: proforma.notes ?? null,
    createdByName: proforma.createdByName ?? null,
    createdAt: proforma.createdAt,
  }
}

export const billingRoutes: FastifyPluginAsync = async (app) => {
  app.get('/services', async (request, reply) => {
    if (!requireRequester(request, reply)) return
    const services = await ServiceItem.find().sort({ nameKey: 1 }).lean()
    return services.map(serializeService)
  })

  app.post<{ Body: ServiceBody & { name: string; price: number } }>(
    '/services',
    {
      schema: {
        body: {
          type: 'object',
          required: ['name', 'price'],
          additionalProperties: false,
          properties: serviceProperties,
        },
      },
    },
    async (request, reply) => {
      if (!requireRequester(request, reply, 'editRecords')) return
      const body = request.body
      const name = body.name.trim()
      if (!name) return reply.status(400).send({ message: 'Enter the service’s name.' })
      const values: Partial<ServiceItemDoc> = { name, nameKey: name.toLowerCase(), priceCents: toCents(body.price) }
      const description = clean(body.description)
      if (description) values.description = description
      const unit = clean(body.unit)
      if (unit) values.unit = unit
      try {
        const service = await ServiceItem.create(values)
        return reply.status(201).send(serializeService(service.toObject()))
      } catch (error) {
        if (isDuplicateKeyError(error)) {
          return reply.status(409).send({ message: `"${name}" is already in the services list.` })
        }
        throw error
      }
    },
  )

  app.patch<{ Params: { serviceId: string }; Body: ServiceBody }>(
    '/services/:serviceId',
    {
      schema: {
        params: { type: 'object', properties: { serviceId: idSchema } },
        body: { type: 'object', minProperties: 1, additionalProperties: false, properties: serviceProperties },
      },
    },
    async (request, reply) => {
      if (!requireRequester(request, reply, 'editRecords')) return
      const body = request.body
      const changes: Record<string, unknown> = {}
      if (body.name !== undefined) {
        const name = body.name.trim()
        if (!name) return reply.status(400).send({ message: 'Enter the service’s name.' })
        changes.name = name
        changes.nameKey = name.toLowerCase()
      }
      if (body.price !== undefined) changes.priceCents = toCents(body.price)
      if (body.description !== undefined) changes.description = clean(body.description) ?? null
      if (body.unit !== undefined) changes.unit = clean(body.unit) ?? null
      try {
        const service = await ServiceItem.findByIdAndUpdate(request.params.serviceId, toUpdate(changes), {
          new: true,
          runValidators: true,
        }).lean()
        if (!service) return reply.status(404).send({ message: 'Service not found' })
        return serializeService(service)
      } catch (error) {
        if (isDuplicateKeyError(error)) {
          return reply.status(409).send({ message: `"${body.name?.trim()}" is already in the services list.` })
        }
        throw error
      }
    },
  )

  app.delete<{ Params: { serviceId: string } }>(
    '/services/:serviceId',
    { schema: { params: { type: 'object', properties: { serviceId: idSchema } } } },
    async (request, reply) => {
      if (!requireRequester(request, reply, 'editRecords')) return
      const deleted = await ServiceItem.findByIdAndDelete(request.params.serviceId).lean()
      if (!deleted) return reply.status(404).send({ message: 'Service not found' })
      return reply.status(204).send()
    },
  )

  // ---- Proformas: anyone signed in can make one; deleting needs editRecords ----

  app.get<{ Querystring: { limit?: number } }>(
    '/proformas',
    {
      schema: {
        querystring: { type: 'object', properties: { limit: { type: 'integer', minimum: 1, maximum: 200 } } },
      },
    },
    async (request, reply) => {
      if (!requireRequester(request, reply)) return
      const proformas = await Proforma.find()
        .sort({ number: -1 })
        .limit(request.query.limit ?? 50)
        .lean()
      return proformas.map(serializeProforma)
    },
  )

  app.get<{ Params: { proformaId: string } }>(
    '/proformas/:proformaId',
    { schema: { params: { type: 'object', properties: { proformaId: idSchema } } } },
    async (request, reply) => {
      if (!requireRequester(request, reply)) return
      const proforma = await Proforma.findById(request.params.proformaId).lean()
      if (!proforma) return reply.status(404).send({ message: 'Proforma not found' })
      return serializeProforma(proforma)
    },
  )

  app.post<{ Body: ProformaBody }>(
    '/proformas',
    {
      schema: {
        body: {
          type: 'object',
          required: ['clientName', 'lines'],
          additionalProperties: false,
          properties: {
            issuedOn: { type: 'string', format: 'date' },
            clientName: { type: 'string', minLength: 1, maxLength: 160 },
            ownerId: nullable(idSchema),
            patientId: nullable(idSchema),
            patientName: text(120),
            lines: { type: 'array', minItems: 1, maxItems: 100, items: lineSchema },
            discountPercent: { type: 'number', minimum: 0, maximum: 100 },
            taxPercent: { type: 'number', minimum: 0, maximum: 100 },
            notes: text(2000),
          },
        },
      },
    },
    async (request, reply) => {
      const requester = requireRequester(request, reply)
      if (!requester) return
      const body = request.body
      const clientName = body.clientName.trim()
      if (!clientName) return reply.status(400).send({ message: 'Enter who the proforma is for.' })
      const lines: ProformaLine[] = body.lines.map((line) => {
        const item: ProformaLine = {
          name: line.name.trim(),
          quantity: line.quantity,
          unitPriceCents: toCents(line.unitPrice),
        }
        if (line.serviceId) item.serviceId = line.serviceId
        const description = clean(line.description)
        if (description) item.description = description
        return item
      })
      if (lines.some((line) => !line.name)) {
        return reply.status(400).send({ message: 'Every line needs a name.' })
      }
      const counter = await Counter.findOneAndUpdate(
        { _id: 'proforma' },
        { $inc: { seq: 1 } },
        { upsert: true, new: true },
      ).lean()
      const values: Partial<ProformaDoc> = {
        number: counter!.seq,
        issuedOn: dateFromKey(body.issuedOn ?? clinicToday()),
        clientName,
        lines,
        discountPercent: body.discountPercent ?? 0,
        taxPercent: body.taxPercent ?? 0,
        createdById: requester.userId,
      }
      if (requester.name) values.createdByName = requester.name
      if (body.ownerId) values.ownerId = body.ownerId
      if (body.patientId) values.patientId = body.patientId
      const patientName = clean(body.patientName)
      if (patientName) values.patientName = patientName
      const notes = clean(body.notes)
      if (notes) values.notes = notes
      const proforma = await Proforma.create(values)
      return reply.status(201).send(serializeProforma(proforma.toObject()))
    },
  )

  app.delete<{ Params: { proformaId: string } }>(
    '/proformas/:proformaId',
    { schema: { params: { type: 'object', properties: { proformaId: idSchema } } } },
    async (request, reply) => {
      if (!requireRequester(request, reply, 'editRecords')) return
      const deleted = await Proforma.findByIdAndDelete(request.params.proformaId).lean()
      if (!deleted) return reply.status(404).send({ message: 'Proforma not found' })
      return reply.status(204).send()
    },
  )
}
