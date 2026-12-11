import type { HamurEvent } from 'hamur/server'

/** The part of D1's binding the API uses. */
interface Statement {
  bind(...values: unknown[]): Statement
  first<T = Record<string, unknown>>(): Promise<T | null>
  all<T = Record<string, unknown>>(): Promise<{ results: T[] }>
  run(): Promise<{ meta: { changes: number } }>
}

export interface Env {
  DB: { prepare(query: string): Statement }
  /** Secret. `Authorization: Bearer <ADMIN_TOKEN>` opens the admin endpoints; unset, they stay shut. */
  ADMIN_TOKEN?: string
  /** Optional secret mixed into the IP hash so it cannot be reversed by trying every address. */
  IP_SALT?: string
}

export const envOf = (event: HamurEvent): Env => event.runtime.env as unknown as Env

export class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message)
  }
}

export function json(data: unknown, status = 200, headers: HeadersInit = {}): Response {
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

/** The answer of `handle`, with a thrown `HttpError` as `{ error }` and its status, and any other as a 500. */
export async function answer(handle: () => Promise<Response>): Promise<Response> {
  try {
    return await handle()
  } catch (error) {
    if (error instanceof HttpError) return json({ error: error.message }, error.status)
    console.error(error)
    return json({ error: 'Something went wrong. Try again.' }, 500)
  }
}

export const now = (): string => new Date().toISOString()

export function cookie(request: Request, name: string): string | null {
  for (const part of (request.headers.get('cookie') ?? '').split(';')) {
    const [key, ...value] = part.trim().split('=')
    if (key === name) return value.join('=')
  }
  return null
}

export const setCookie = (name: string, value: string, maxAge: number): string =>
  `${name}=${value}; Path=/api; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`

export function randomToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32))
  return [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('')
}

/** Refuses a request whose `Origin` is another host's. */
export function sameOrigin(request: Request): void {
  const origin = request.headers.get('origin')
  if (origin && new URL(origin).host !== new URL(request.url).host) throw new HttpError(403, 'Wrong origin.')
}

const MAX_BODY = 4096

/** The request's JSON object. A plain cross-site form cannot send a JSON content type, and the `Origin` must be ours. */
export async function body(request: Request): Promise<Record<string, unknown>> {
  sameOrigin(request)
  if (!request.headers.get('content-type')?.startsWith('application/json')) throw new HttpError(415, 'Send JSON.')
  const text = await request.text()
  if (text.length > MAX_BODY) throw new HttpError(413, 'That is too long.')
  try {
    const value: unknown = JSON.parse(text || '{}')
    if (typeof value !== 'object' || value === null || Array.isArray(value)) throw new Error()
    return value as Record<string, unknown>
  } catch {
    throw new HttpError(400, 'Send a JSON object.')
  }
}

export async function sha256(value: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
}
