/**
 * Writes `scripts/ui/reports/sponsors.json`: the public GitHub sponsors of the maintainer account, newest
 * first, for the docs site's footer (owner, 2026-11-05). Only what GitHub shows publicly: login,
 * name, avatar and profile URL; no amounts, no dates, no private sponsorships. The avatars are
 * copied to `apps/ui/public/sponsors/`, so the site's readers ask GitHub for nothing.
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
const IMAGES = resolve(import.meta.dir, '../../apps/ui/public/sponsors')

async function imageOf(e: Entity) {
  const url = new URL(e.avatarUrl)
  url.searchParams.set('s', '144')
  const res = await fetch(url)
  if (!res.ok) throw new Error(`${e.login}: the avatar answers ${res.status}`)
  const name = `${e.login}.${res.headers.get('content-type') === 'image/jpeg' ? 'jpg' : 'png'}`
  await Bun.write(resolve(IMAGES, name), await res.arrayBuffer())
  return `/sponsors/${name}`
}

/** "Email Testing for Developers - SMTP Labs, Inc." is SMTP Labs. */
const nameOf = (e: Entity) => (e.name || e.login).replace(/^.* - /, '').replace(/,? Inc\.?$/, '')

const sponsors = await Promise.all(
  data.nodes
    .map((n) => n.sponsorEntity)
    .filter((e): e is Entity => !!e)
    .map(async (e) => ({
      login: e.login,
      name: nameOf(e),
      image: await imageOf(e),
      url: e.url,
      org: e.__typename === 'Organization',
    })),
)
const out = resolve(import.meta.dir, 'reports/sponsors.json')
writeFileSync(
  out,
  `${JSON.stringify({ account: ACCOUNT, page: `https://github.com/sponsors/${ACCOUNT}`, sponsors }, null, 2)}\n`,
)
console.log(`${sponsors.length} public sponsors of ${ACCOUNT} → scripts/ui/reports/sponsors.json`)
