import { cookie, sha256, type Env } from './http.ts'

export const MAX_VOTES = 3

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
