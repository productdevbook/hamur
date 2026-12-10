import { defineHandler } from 'hamur/server'
import { NAME, param } from './fields.ts'
import { answer, envOf, HttpError, json, now, sha256, type Env } from './http.ts'

/** Compares in constant time, so the token cannot be guessed a character at a time. */
async function requireAdmin(request: Request, env: Env): Promise<void> {
  const header = request.headers.get('authorization') ?? ''
  const given = header.startsWith('Bearer ') ? header.slice(7) : ''
  if (!env.ADMIN_TOKEN || !given) throw new HttpError(401, 'Admin token required.')
  const [a, b] = await Promise.all([sha256(given), sha256(env.ADMIN_TOKEN)])
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  if (diff !== 0) throw new HttpError(403, 'Wrong admin token.')
}

/** A CSV cell; a leading = + - @ is quoted away so a spreadsheet does not run it as a formula. */
function cell(value: unknown): string {
  let text = value === null || value === undefined ? '' : String(value)
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

const HEADER = ['source', 'email', 'frameworks', 'github', 'name_suggestion', 'note', 'consent_at', 'created_at', 'updated_at']

/** Every early access application as CSV, with those of the first version of the site, when people signed in with GitHub. */
export const exportApplications = defineHandler({
  route: '/api/admin/applications',
  method: 'GET',
  raw: true,
  handler: (_, { event }) =>
    answer(async () => {
      const env = envOf(event)
      await requireAdmin(event.request, env)
      const { results: applications } = await env.DB.prepare(
        `SELECT email, frameworks, github, name_suggestion, consent_at, created_at, updated_at
         FROM applications ORDER BY created_at`,
      ).all<Record<string, string | null>>()
      const { results: legacy } = await env.DB.prepare(
        `SELECT email, framework, login, wish, email_consent_at, early_access_at FROM users
         WHERE early_access_at IS NOT NULL ORDER BY early_access_at`,
      ).all<Record<string, string | null>>()
      const rows = [
        ...applications.map((a) => [
          'application',
          a.email,
          (JSON.parse(a.frameworks ?? '[]') as string[]).join(' '),
          a.github,
          a.name_suggestion,
          '',
          a.consent_at,
          a.created_at,
          a.updated_at,
        ]),
        ...legacy.map((u) => [
          'github-sign-in',
          u.email,
          u.framework,
          u.login,
          '',
          u.wish,
          u.email_consent_at,
          u.early_access_at,
          '',
        ]),
      ]
      const csv = [HEADER, ...rows].map((row) => row.map(cell).join(',')).join('\r\n') + '\r\n'
      return new Response(csv, {
        headers: {
          'content-type': 'text/csv; charset=utf-8',
          'content-disposition': `attachment; filename="applications-${now().slice(0, 10)}.csv"`,
          'cache-control': 'no-store',
        },
      })
    }),
})

/** Takes a name off the board; its votes stop counting. */
export const hideName = defineHandler({
  route: '/api/admin/names/:name/hide',
  method: 'POST',
  raw: true,
  handler: (_, { event }) =>
    answer(async () => {
      const env = envOf(event)
      const name = param(event.params.name)
      await requireAdmin(event.request, env)
      if (!NAME.test(name)) throw new HttpError(404, 'No such name.')
      const { meta } = await env.DB.prepare('UPDATE names SET hidden_at = COALESCE(hidden_at, ?) WHERE name = ?')
        .bind(now(), name)
        .run()
      if (!meta.changes) throw new HttpError(404, 'No such name.')
      return json({ ok: true, name })
    }),
})
