/**
 * Writes `scripts/ui/reports/sponsors.json`: the public GitHub sponsors of the maintainer account, newest
 * first, for the docs site's footer (owner, 2026-11-05). Only what GitHub shows publicly: login,
 * name, avatar and profile URL; no amounts, no dates, no private sponsorships.
 *
 *   bun scripts/ui/sponsors.ts            # uses `gh api` (the gh CLI's login)
 *   GITHUB_TOKEN=… bun scripts/ui/sponsors.ts
 */
import { writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

const ACCOUNT = 'productdevbook'
const QUERY = `query($login: String!) {
  user(login: $login) {
    sponsorshipsAsMaintainer(first: 100, orderBy: {field: CREATED_AT, direction: DESC}) {
      totalCount
      nodes { sponsorEntity { __typename
        ... on User { login name avatarUrl url }
        ... on Organization { login name avatarUrl url } } }
    }
  }
}`

interface Entity {
  __typename: 'User' | 'Organization'
  login: string
  name: string | null
  avatarUrl: string
  url: string
}

async function query(): Promise<{ totalCount: number; nodes: { sponsorEntity: Entity | null }[] }> {
  const token = process.env.GITHUB_TOKEN
  if (token) {
    const res = await fetch('https://api.github.com/graphql', {
      method: 'POST',
      headers: { authorization: `bearer ${token}`, 'content-type': 'application/json' },
      body: JSON.stringify({ query: QUERY, variables: { login: ACCOUNT } }),
    })
    const json = (await res.json()) as any
    if (json.errors) throw new Error(JSON.stringify(json.errors))
    return json.data.user.sponsorshipsAsMaintainer
  }
  const proc = Bun.spawnSync([
    'gh',
    'api',
    'graphql',
    '-f',
    `query=${QUERY}`,
    '-f',
    `login=${ACCOUNT}`,
  ])
  if (proc.exitCode !== 0) throw new Error(proc.stderr.toString())
  return JSON.parse(proc.stdout.toString()).data.user.sponsorshipsAsMaintainer
}

const data = await query()
const sponsors = data.nodes
  .map((n) => n.sponsorEntity)
  .filter((e): e is Entity => !!e)
  .map((e) => ({
    login: e.login,
    name: e.name || e.login,
    avatar: e.avatarUrl,
    url: e.url,
    org: e.__typename === 'Organization',
  }))
const out = resolve(import.meta.dir, 'scripts/ui/reports/sponsors.json')
writeFileSync(
  out,
  `${JSON.stringify({ account: ACCOUNT, page: `https://github.com/sponsors/${ACCOUNT}`, sponsors }, null, 2)}\n`,
)
console.log(`${sponsors.length} public sponsors of ${ACCOUNT} → scripts/ui/reports/sponsors.json`)
