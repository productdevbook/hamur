import { defineHandler } from 'hamur/server'
import { readEmail, readName } from './fields.ts'
import { answer, body, envOf, HttpError, json, now } from './http.ts'
import { ipHash, rateLimit } from './limits.ts'
import { addName } from './names.ts'

const FRAMEWORKS = ['react', 'vue', 'svelte', 'angular', 'solid']
const GITHUB = /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i

/** An early access application; the same email updates its own. A suggested name also goes on the board. */
export const postApplication = defineHandler({
  route: '/api/applications',
  method: 'POST',
  raw: true,
  handler: (_, { event }) =>
    answer(async () => {
      const env = envOf(event)
      const input = await body(event.request)
      const ip = await ipHash(event.request, env)
      await rateLimit(env, ip, 'application')
      const email = readEmail(input.email)
      const picked: unknown[] = Array.isArray(input.frameworks) ? input.frameworks : []
      if (!picked.length || picked.some((f) => typeof f !== 'string' || !FRAMEWORKS.includes(f)))
        throw new HttpError(400, 'Pick at least one framework.')
      const frameworks = FRAMEWORKS.filter((f) => picked.includes(f))
      let github: string | null = null
      if (input.github !== undefined && input.github !== null && input.github !== '') {
        github = typeof input.github === 'string' ? input.github.trim().replace(/^@/, '') : ''
        if (!GITHUB.test(github))
          throw new HttpError(400, 'Use a GitHub username: letters, numbers and single dashes, up to 39.')
      }
      const name = input.name === undefined || input.name === null || input.name === '' ? null : readName(input.name)
      const consent = input.consent === true
      const time = now()
      await env.DB.prepare(
        `INSERT INTO applications
           (email, frameworks, github, name_suggestion, consent_at, created_at, updated_at, ip_hash)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?6, ?7)
         ON CONFLICT (email) DO UPDATE SET
           frameworks = excluded.frameworks,
           github = excluded.github,
           name_suggestion = excluded.name_suggestion,
           consent_at = CASE WHEN excluded.consent_at IS NULL THEN NULL
                             ELSE COALESCE(applications.consent_at, excluded.consent_at) END,
           updated_at = excluded.updated_at,
           ip_hash = excluded.ip_hash`,
      )
        .bind(email, JSON.stringify(frameworks), github, name, consent ? time : null, time, ip)
        .run()
      const status = name ? await addName(env, name, email) : null
      return json({ ok: true, name: name ? { name, status } : null }, 201)
    }),
})
