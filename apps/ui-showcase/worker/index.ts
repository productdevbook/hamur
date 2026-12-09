/**
 * API for the showcase, stored in D1: early access applications, the name board and its votes,
 * and two admin endpoints behind a bearer token. No accounts and no sign-in.
 */
interface Env {
  DB: D1Database
  ASSETS: Fetcher
  /** Secret. `Authorization: Bearer <ADMIN_TOKEN>` opens the admin endpoints; unset, they stay shut. */
  ADMIN_TOKEN?: string
  /** Optional secret mixed into the IP hash so it cannot be reversed by trying every address. */
  IP_SALT?: string
}

const FRAMEWORKS = ['react', 'vue', 'svelte', 'angular', 'solid']
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const NAME = /^[a-z0-9][a-z0-9-]{1,23}$/
const GITHUB = /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i
const MAX_EMAIL = 254
const MAX_BODY = 4096
const MAX_VOTES = 3
const VOTER_DAYS = 365
/** Writes allowed per IP hash per minute. */
const LIMITS = { application: 5, name: 5, voter: 5, vote: 30 } as const

class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message)
  }
}

const now = () => new Date().toISOString()

function json(data: unknown, status = 200, headers: HeadersInit = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'content-type': 'application/json',
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
      ...headers,
    },
  })
}

function cookie(request: Request, name: string) {
  for (const part of (request.headers.get('cookie') ?? '').split(';')) {
    const [key, ...value] = part.trim().split('=')
    if (key === name) return value.join('=')
  }
  return null
}

const setCookie = (name: string, value: string, maxAge: number) =>
  `${name}=${value}; Path=/api; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`

function randomToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(32))
  return [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('')
}

async function sha256(value: string) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
}

const ipHash = (request: Request, env: Env) =>
  sha256(
    `${env.IP_SALT ?? 'component-showcase'}:${request.headers.get('cf-connecting-ip') ?? 'local'}`,
  )

/** Counts a write for this IP hash in the current minute and refuses it past the limit. */
async function rateLimit(env: Env, ip: string, bucket: keyof typeof LIMITS) {
  const window = Math.floor(Date.now() / 60000)
  const row = await env.DB.prepare(
    `INSERT INTO rate_limits (bucket, ip_hash, window_start, count) VALUES (?, ?, ?, 1)
     ON CONFLICT (bucket, ip_hash, window_start) DO UPDATE SET count = count + 1
     RETURNING count`,
  )
    .bind(bucket, ip, window)
    .first<{ count: number }>()
  // Old windows are of no use; clear them now and then.
  if (Math.random() < 0.02) {
    await env.DB.prepare('DELETE FROM rate_limits WHERE window_start < ?')
      .bind(window - 60)
      .run()
  }
  if ((row?.count ?? 0) > LIMITS[bucket]) {
    throw new HttpError(429, 'Too many requests from your network. Wait a minute and try again.')
  }
}

async function body(request: Request) {
  // A JSON content type cannot be sent by a plain cross-site form, and the Origin must be ours.
  const origin = request.headers.get('origin')
  if (origin && new URL(origin).host !== new URL(request.url).host)
    throw new HttpError(403, 'Wrong origin.')
  if (!request.headers.get('content-type')?.startsWith('application/json')) {
    throw new HttpError(415, 'Send JSON.')
  }
  const text = await request.text()
  if (text.length > MAX_BODY) throw new HttpError(413, 'That is too long.')
  try {
    const value = JSON.parse(text || '{}')
    if (typeof value !== 'object' || value === null || Array.isArray(value)) throw new Error()
    return value as Record<string, unknown>
  } catch {
    throw new HttpError(400, 'Send a JSON object.')
  }
}

function readEmail(value: unknown) {
  const email = typeof value === 'string' ? value.trim().toLowerCase() : ''
  if (!email || email.length > MAX_EMAIL || !EMAIL.test(email)) {
    throw new HttpError(400, 'Enter an email address like name@example.com.')
  }
  return email
}

function readName(value: unknown) {
  const name = typeof value === 'string' ? value.trim().toLowerCase() : ''
  if (!NAME.test(name))
    throw new HttpError(400, 'Use 2 to 24 lowercase letters, numbers or dashes.')
  return name
}

interface Voter {
  id: number
  email: string
}

async function currentVoter(request: Request, env: Env) {
  const token = cookie(request, 'voter')
  if (!token || !/^[0-9a-f]{64}$/.test(token)) return null
  return env.DB.prepare('SELECT id, email FROM voters WHERE token_hash = ?')
    .bind(await sha256(token))
    .first<Voter>()
}

async function voterVotes(env: Env, voter: Voter) {
  const { results } = await env.DB.prepare(
    `SELECT v.name FROM name_votes v JOIN names n ON n.name = v.name
     WHERE v.voter_id = ? AND n.hidden_at IS NULL ORDER BY v.created_at`,
  )
    .bind(voter.id)
    .all<{ name: string }>()
  return results.map((row) => row.name)
}

async function publicVoter(env: Env, voter: Voter | null) {
  return voter ? { email: voter.email, votes: await voterVotes(env, voter) } : null
}

/** Inserts a name unless it exists (or was hidden). */
async function addName(env: Env, name: string, email: string | null) {
  const { meta } = await env.DB.prepare(
    'INSERT OR IGNORE INTO names (name, suggested_by_email, created_at) VALUES (?, ?, ?)',
  )
    .bind(name, email, now())
    .run()
  if (meta.changes) return 'added' as const
  const existing = await env.DB.prepare('SELECT hidden_at FROM names WHERE name = ?')
    .bind(name)
    .first<{ hidden_at: string | null }>()
  return existing?.hidden_at ? ('unavailable' as const) : ('exists' as const)
}

async function postApplication(request: Request, env: Env) {
  const input = await body(request)
  const ip = await ipHash(request, env)
  await rateLimit(env, ip, 'application')
  const email = readEmail(input.email)
  const picked = Array.isArray(input.frameworks) ? input.frameworks : []
  if (!picked.length || picked.some((f) => typeof f !== 'string' || !FRAMEWORKS.includes(f))) {
    throw new HttpError(400, 'Pick at least one framework.')
  }
  const frameworks = FRAMEWORKS.filter((f) => picked.includes(f))
  let github: string | null = null
  if (input.github !== undefined && input.github !== null && input.github !== '') {
    github = typeof input.github === 'string' ? input.github.trim().replace(/^@/, '') : ''
    if (!GITHUB.test(github)) {
      throw new HttpError(
        400,
        'Use a GitHub username: letters, numbers and single dashes, up to 39.',
      )
    }
  }
  const name =
    input.name === undefined || input.name === null || input.name === ''
      ? null
      : readName(input.name)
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
}

async function listNames(url: URL, request: Request, env: Env) {
  const sort = url.searchParams.get('sort') === 'new' ? 'new' : 'top'
  const voter = await currentVoter(request, env)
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
}

async function postName(request: Request, env: Env) {
  const input = await body(request)
  await rateLimit(env, await ipHash(request, env), 'name')
  const name = readName(input.name)
  const voter = await currentVoter(request, env)
  const status = await addName(env, name, voter?.email ?? null)
  if (status === 'exists')
    throw new HttpError(409, 'That name is already on the board. Vote for it instead.')
  if (status === 'unavailable')
    throw new HttpError(409, 'That name is not available. Try another one.')
  const row = await env.DB.prepare('SELECT created_at FROM names WHERE name = ?')
    .bind(name)
    .first<{ created_at: string }>()
  return json(
    { name: { name, createdAt: row?.created_at ?? now(), votes: 0, voted: false, mine: true } },
    201,
  )
}

async function postVoter(request: Request, env: Env) {
  const input = await body(request)
  await rateLimit(env, await ipHash(request, env), 'voter')
  const email = readEmail(input.email)
  const token = randomToken()
  const tokenHash = await sha256(token)
  // The same email is the same voter (and keeps its votes); it gets a fresh token for this browser.
  const voter = await env.DB.prepare(
    `INSERT INTO voters (token_hash, email, created_at) VALUES (?, ?, ?)
     ON CONFLICT (email) DO UPDATE SET token_hash = excluded.token_hash
     RETURNING id, email`,
  )
    .bind(tokenHash, email, now())
    .first<Voter>()
  return json({ voter: await publicVoter(env, voter) }, 200, {
    'set-cookie': setCookie('voter', token, VOTER_DAYS * 86400),
  })
}

async function deleteVoter(request: Request) {
  const origin = request.headers.get('origin')
  if (origin && new URL(origin).host !== new URL(request.url).host)
    throw new HttpError(403, 'Wrong origin.')
  return json({ ok: true }, 200, { 'set-cookie': setCookie('voter', '', 0) })
}

async function toggleVote(name: string, request: Request, env: Env) {
  await body(request)
  await rateLimit(env, await ipHash(request, env), 'vote')
  if (!NAME.test(name)) throw new HttpError(404, 'That name is not on the board.')
  const voter = await currentVoter(request, env)
  if (!voter) throw new HttpError(401, 'Enter your email first, so each person counts once.')
  const exists = await env.DB.prepare(
    'SELECT 1 AS ok FROM names WHERE name = ? AND hidden_at IS NULL',
  )
    .bind(name)
    .first()
  if (!exists) throw new HttpError(404, 'That name is not on the board.')

  const { meta } = await env.DB.prepare('DELETE FROM name_votes WHERE name = ? AND voter_id = ?')
    .bind(name, voter.id)
    .run()
  let voted = false
  if (!meta.changes) {
    // Insert only while the voter has fewer than three votes on names that are still listed.
    const insert = await env.DB.prepare(
      `INSERT OR IGNORE INTO name_votes (name, voter_id, created_at)
       SELECT ?1, ?2, ?3
       WHERE (SELECT COUNT(*) FROM name_votes v JOIN names n ON n.name = v.name
              WHERE v.voter_id = ?2 AND n.hidden_at IS NULL) < ?4`,
    )
      .bind(name, voter.id, now(), MAX_VOTES)
      .run()
    if (!insert.meta.changes) {
      throw new HttpError(
        409,
        `You have used your ${MAX_VOTES} votes. Remove one to vote for another.`,
      )
    }
    voted = true
  }
  const count = await env.DB.prepare('SELECT COUNT(*) AS votes FROM name_votes WHERE name = ?')
    .bind(name)
    .first<{ votes: number }>()
  return json({ voted, votes: count?.votes ?? 0, voter: await publicVoter(env, voter) })
}

/** Compares in constant time, so the token cannot be guessed a character at a time. */
async function requireAdmin(request: Request, env: Env) {
  const header = request.headers.get('authorization') ?? ''
  const given = header.startsWith('Bearer ') ? header.slice(7) : ''
  if (!env.ADMIN_TOKEN || !given) throw new HttpError(401, 'Admin token required.')
  const [a, b] = await Promise.all([sha256(given), sha256(env.ADMIN_TOKEN)])
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  if (diff !== 0) throw new HttpError(403, 'Wrong admin token.')
}

/** A CSV cell; a leading = + - @ is quoted away so a spreadsheet does not run it as a formula. */
function cell(value: unknown) {
  let text = value === null || value === undefined ? '' : String(value)
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

async function exportApplications(request: Request, env: Env) {
  await requireAdmin(request, env)
  const { results: applications } = await env.DB.prepare(
    `SELECT email, frameworks, github, name_suggestion, consent_at, created_at, updated_at
     FROM applications ORDER BY created_at`,
  ).all<Record<string, string | null>>()
  // Early access from the first version of the site, when people signed in with GitHub.
  const { results: legacy } = await env.DB.prepare(
    `SELECT email, framework, login, wish, email_consent_at, early_access_at FROM users
     WHERE early_access_at IS NOT NULL ORDER BY early_access_at`,
  ).all<Record<string, string | null>>()
  const header = [
    'source',
    'email',
    'frameworks',
    'github',
    'name_suggestion',
    'note',
    'consent_at',
    'created_at',
    'updated_at',
  ]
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
  const csv = [header, ...rows].map((row) => row.map(cell).join(',')).join('\r\n') + '\r\n'
  return new Response(csv, {
    headers: {
      'content-type': 'text/csv; charset=utf-8',
      'content-disposition': `attachment; filename="applications-${now().slice(0, 10)}.csv"`,
      'cache-control': 'no-store',
    },
  })
}

async function hideName(name: string, request: Request, env: Env) {
  await requireAdmin(request, env)
  if (!NAME.test(name)) throw new HttpError(404, 'No such name.')
  const { meta } = await env.DB.prepare(
    'UPDATE names SET hidden_at = COALESCE(hidden_at, ?) WHERE name = ?',
  )
    .bind(now(), name)
    .run()
  if (!meta.changes) throw new HttpError(404, 'No such name.')
  return json({ ok: true, name })
}

function decode(value: string) {
  try {
    return decodeURIComponent(value)
  } catch {
    return ''
  }
}

async function route(request: Request, env: Env, url: URL) {
  const { pathname: path } = url
  const { method } = request
  const vote = /^\/api\/names\/([^/]+)\/vote$/.exec(path)
  const hide = /^\/api\/admin\/names\/([^/]+)\/hide$/.exec(path)

  if (method === 'POST' && path === '/api/applications') return postApplication(request, env)
  if (method === 'GET' && path === '/api/names') return listNames(url, request, env)
  if (method === 'POST' && path === '/api/names') return postName(request, env)
  if (method === 'POST' && path === '/api/voter') return postVoter(request, env)
  if (method === 'DELETE' && path === '/api/voter') return deleteVoter(request)
  if (method === 'POST' && vote) return toggleVote(decode(vote[1]), request, env)
  if (method === 'GET' && path === '/api/admin/applications')
    return exportApplications(request, env)
  if (method === 'POST' && hide) return hideName(decode(hide[1]), request, env)
  throw new HttpError(404, 'Not found.')
}

export default {
  async fetch(request: Request, env: Env) {
    const url = new URL(request.url)
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(request)
    try {
      return await route(request, env, url)
    } catch (error) {
      if (error instanceof HttpError) return json({ error: error.message }, error.status)
      console.error(error)
      return json({ error: 'Something went wrong. Try again.' }, 500)
    }
  },
} satisfies ExportedHandler<Env>
