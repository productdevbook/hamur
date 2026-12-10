import { defineHandler } from 'hamur/server'
import { answer, envOf, json } from './http.ts'
import { MAX_VOTES, currentVoter, publicVoter } from './voters.ts'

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
