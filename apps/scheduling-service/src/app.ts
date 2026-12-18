import Fastify from 'fastify'
import { disconnectDatabase } from './lib/db.js'
import { appointmentRoutes } from './routes/appointments.js'
import { healthRoutes } from './routes/health.js'
import { clinicHoursRoutes } from './routes/clinicHours.js'
import { closedDayRoutes } from './routes/closedDays.js'
import { treatmentRoutes } from './routes/treatments.js'
import { customSeriesRoutes } from './routes/customSeries.js'

export function buildApp() {
  const app = Fastify({ logger: true })

  // Only the gateway and sibling services may call this service.
  app.addHook('onRequest', async (request, reply) => {
    if (request.url === '/health') return
    const expected = process.env.INTERNAL_API_TOKEN
    if (!expected || request.headers['x-internal-token'] !== expected) {
      return reply.status(401).send({ message: 'Unauthorized' })
    }
  })

  app.register(healthRoutes)
  app.register(appointmentRoutes)
  app.register(treatmentRoutes)
  app.register(customSeriesRoutes)
  app.register(closedDayRoutes)
  app.register(clinicHoursRoutes)

  app.addHook('onClose', async () => {
    await disconnectDatabase()
  })

  return app
}
