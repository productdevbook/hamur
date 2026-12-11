import { defineHandler } from 'hamur/server'
import { readEmail } from './fields.ts'
import { answer, body, cookie, envOf, json, now, randomToken, sameOrigin, setCookie, sha256, type Env } from './http.ts'
import { ipHash, rateLimit } from './limits.ts'

export const MAX_VOTES = 3
const VOTER_DAYS = 365

export interface Voter {
  id: number
  email: string
}

export async function currentVoter(request: Request, env: Env): Promise<Voter | null> {
  const token = cookie(request, 'voter')
  if (!token || !/^[0-9a-f]{64}$/.test(token)) return null
  return env.DB.prepare('SELECT id, email FROM voters WHERE token_hash = ?')
    .bind(await sha256(token))
    .first<Voter>()
}

async function voterVotes(env: Env, voter: Voter): Promise<string[]> {
  const { results } = await env.DB.prepare(
    `SELECT v.name FROM name_votes v JOIN names n ON n.name = v.name
     WHERE v.voter_id = ? AND n.hidden_at IS NULL ORDER BY v.created_at`,
  )
    .bind(voter.id)
    .all<{ name: string }>()
  return results.map((row) => row.name)
}

export async function publicVoter(env: Env, voter: Voter | null): Promise<{ email: string; votes: string[] } | null> {
  return voter ? { email: voter.email, votes: await voterVotes(env, voter) } : null
}

/** Signs a browser in as the voter of an email: the same email is the same voter and keeps its votes, with a fresh token. */
export const postVoter = defineHandler({
  route: '/api/voter',
  method: 'POST',
  raw: true,
  handler: (_, { event }) =>
    answer(async () => {
      const env = envOf(event)
      const input = await body(event.request)
      await rateLimit(env, await ipHash(event.request, env), 'voter')
      const email = readEmail(input.email)
      const token = randomToken()
      const voter = await env.DB.prepare(
        `INSERT INTO voters (token_hash, email, created_at) VALUES (?, ?, ?)
         ON CONFLICT (email) DO UPDATE SET token_hash = excluded.token_hash
         RETURNING id, email`,
      )
        .bind(await sha256(token), email, now())
        .first<Voter>()
      return json({ voter: await publicVoter(env, voter) }, 200, {
        'set-cookie': setCookie('voter', token, VOTER_DAYS * 86400),
      })
    }),
})

/** Signs the browser out: clears its voter cookie. */
export const deleteVoter = defineHandler({
  route: '/api/voter',
  method: 'DELETE',
  raw: true,
  handler: (_, { event }) =>
    answer(async () => {
      sameOrigin(event.request)
      return json({ ok: true }, 200, { 'set-cookie': setCookie('voter', '', 0) })
    }),
})
