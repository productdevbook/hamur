import { defineHandler } from 'hamur/server'
import { NAME, param, readName } from './fields.ts'
import { answer, body, envOf, HttpError, json, now, type Env } from './http.ts'
import { ipHash, rateLimit } from './limits.ts'
import { MAX_VOTES, currentVoter, publicVoter } from './voters.ts'

/** Inserts a name unless it exists (or was hidden). */
export async function addName(env: Env, name: string, email: string | null): Promise<'added' | 'exists' | 'unavailable'> {
  const { meta } = await env.DB.prepare('INSERT OR IGNORE INTO names (name, suggested_by_email, created_at) VALUES (?, ?, ?)')
    .bind(name, email, now())
    .run()
  if (meta.changes) return 'added'
  const existing = await env.DB.prepare('SELECT hidden_at FROM names WHERE name = ?')
    .bind(name)
    .first<{ hidden_at: string | null }>()
  return existing?.hidden_at ? 'unavailable' : 'exists'
}

/** The name board: every listed name with its votes, the visitor's own votes and marks. */
export const listNames = defineHandler({
  route: '/api/names',
  method: 'GET',
  raw: true,
  handler: (_, { event }) =>
    answer(async () => {
      const env = envOf(event)
      const sort = event.url.searchParams.get('sort') === 'new' ? 'new' : 'top'
      const voter = await currentVoter(event.request, env)
      const { results } = await env.DB.prepare(
        `SELECT n.name, n.created_at AS createdAt,
           (SELECT COUNT(*) FROM name_votes v WHERE v.name = n.name) AS votes,
           EXISTS (SELECT 1 FROM name_votes v WHERE v.name = n.name AND v.voter_id = ?1) AS voted,
           (n.suggested_by_email IS NOT NULL AND n.suggested_by_email = ?2) AS mine
         FROM names n WHERE n.hidden_at IS NULL
         ORDER BY ${sort === 'top' ? 'votes DESC, n.created_at ASC' : 'n.created_at DESC'}
         LIMIT 500`,
      )
        .bind(voter?.id ?? 0, voter?.email ?? '')
        .all<{ name: string; createdAt: string; votes: number; voted: number; mine: number }>()
      return json({
        names: results.map((row) => ({ ...row, voted: Boolean(row.voted), mine: Boolean(row.mine) })),
        voter: await publicVoter(env, voter),
        maxVotes: MAX_VOTES,
      })
    }),
})

/** Puts a name on the board, as the signed-in voter's when there is one. */
export const postName = defineHandler({
  route: '/api/names',
  method: 'POST',
  raw: true,
  handler: (_, { event }) =>
    answer(async () => {
      const env = envOf(event)
      const input = await body(event.request)
      await rateLimit(env, await ipHash(event.request, env), 'name')
      const name = readName(input.name)
      const voter = await currentVoter(event.request, env)
      const status = await addName(env, name, voter?.email ?? null)
      if (status === 'exists') throw new HttpError(409, 'That name is already on the board. Vote for it instead.')
      if (status === 'unavailable') throw new HttpError(409, 'That name is not available. Try another one.')
      const row = await env.DB.prepare('SELECT created_at FROM names WHERE name = ?')
        .bind(name)
        .first<{ created_at: string }>()
      return json({ name: { name, createdAt: row?.created_at ?? now(), votes: 0, voted: false, mine: true } }, 201)
    }),
})

/** Adds the voter's vote to a name, or takes it back; a voter has `MAX_VOTES` on the names still listed. */
export const voteName = defineHandler({
  route: '/api/names/:name/vote',
  method: 'POST',
  raw: true,
  handler: (_, { event }) =>
    answer(async () => {
      const env = envOf(event)
      const name = param(event.params.name)
      await body(event.request)
      await rateLimit(env, await ipHash(event.request, env), 'vote')
      if (!NAME.test(name)) throw new HttpError(404, 'That name is not on the board.')
      const voter = await currentVoter(event.request, env)
      if (!voter) throw new HttpError(401, 'Enter your email first, so each person counts once.')
      const exists = await env.DB.prepare('SELECT 1 AS ok FROM names WHERE name = ? AND hidden_at IS NULL')
        .bind(name)
        .first()
      if (!exists) throw new HttpError(404, 'That name is not on the board.')
      const { meta } = await env.DB.prepare('DELETE FROM name_votes WHERE name = ? AND voter_id = ?')
        .bind(name, voter.id)
        .run()
      let voted = false
      if (!meta.changes) {
        const insert = await env.DB.prepare(
          `INSERT OR IGNORE INTO name_votes (name, voter_id, created_at)
           SELECT ?1, ?2, ?3
           WHERE (SELECT COUNT(*) FROM name_votes v JOIN names n ON n.name = v.name
                  WHERE v.voter_id = ?2 AND n.hidden_at IS NULL) < ?4`,
        )
          .bind(name, voter.id, now(), MAX_VOTES)
          .run()
        if (!insert.meta.changes)
          throw new HttpError(409, `You have used your ${MAX_VOTES} votes. Remove one to vote for another.`)
        voted = true
      }
      const count = await env.DB.prepare('SELECT COUNT(*) AS votes FROM name_votes WHERE name = ?')
        .bind(name)
        .first<{ votes: number }>()
      return json({ voted, votes: count?.votes ?? 0, voter: await publicVoter(env, voter) })
    }),
})
