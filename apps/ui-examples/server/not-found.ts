import { defineHandler } from 'hamur/server'
import { json } from './http.ts'

/** Any other path under `/api/`. */
export const apiNotFound = defineHandler({
  route: '/api/**:path',
  method: '*',
  raw: true,
  handler: () => json({ error: 'Not found.' }, 404),
})
