import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E2443 } from "../shared/diagnostics/server/HAMUR_E2443.ts"
import { HAMUR_E2444 } from "../shared/diagnostics/server/HAMUR_E2444.ts"
import { createError, isHamurError } from "../app/error.ts"
import { readBodyBytes } from "./body.ts"
import { revalidatePath, revalidateTag, revalidationTag } from "./cache.ts"
import { checkCacheTag } from "./cache-tag.ts"
import { timingSafeEqual } from "./crypto/timing-safe-equal.ts"
import { reportError, type HamurEvent } from "./event.ts"
import { errorJson } from "./handler.ts"
import { isPlainObject, readSecret, type Secret } from "./storage/secrets.ts"

/** `<baseURL>_hamur/revalidate`, after the base, unless `server.revalidate.path` names another. */
export const REVALIDATE_PATH = "/_hamur/revalidate"
export const REVALIDATE_TOKEN_ENV = "HAMUR_REVALIDATE_TOKEN"

const MIN_TOKEN_LENGTH = 32
/** A host's storage can fail partway through a large `Promise.all` of counter writes (Workers KV), so one request stays small. */
const MAX_TARGETS = 1000
const JSON_TYPE = "application/json; charset=utf-8"
const SHAPE = 'Expected { tags?: string[], paths?: Array<string | { path: string, type?: "page" | "layout" }> }'

export interface RevalidateOptions {
  token?: Secret
  path?: string
}

/** `undefined` for a path other than the endpoint's; `token` is `undefined` until it was read, and every request is then refused. */
export type RevalidateEndpoint = (
  event: HamurEvent,
  path: string | undefined,
  token: string | undefined,
) => Promise<Response> | undefined

interface Revalidation {
  tags: string[]
  paths: Array<{ path: string; type?: "page" | "layout" }>
}

/**
 * The token from `token`, else `HAMUR_REVALIDATE_TOKEN` of `env`; an `env("NAME")` token is read from the
 * `app/env.ts` values. A failure names the length, never the text.
 */
export function revalidateToken(options: RevalidateOptions, env: Record<string, unknown> | undefined): string {
  const { token } = options
  let value: string
  if (token === undefined) {
    const fromEnv = env?.[REVALIDATE_TOKEN_ENV]
    if (typeof fromEnv !== "string" || fromEnv === "")
      throw new DiagnosticError(HAMUR_E2443, { env: REVALIDATE_TOKEN_ENV })
    value = fromEnv
  } else value = readSecret(token, "server.revalidate.token")
  if (value.length < MIN_TOKEN_LENGTH)
    throw new DiagnosticError(HAMUR_E2444, { min: MIN_TOKEN_LENGTH, got: value.length })
  return value
}

const json = (body: unknown, status: number, headers?: Record<string, string>) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...headers, "content-type": JSON_TYPE, "cache-control": "no-store" },
  })

const failed = (status: number, message?: string, headers?: Record<string, string>) => {
  const answer = new Headers(headers)
  answer.set("cache-control", "no-store")
  return errorJson(createError(message === undefined ? { status } : { status, message }), answer)
}

function revalidation(raw: Uint8Array | undefined): Revalidation | undefined {
  let body: unknown
  try {
    body = JSON.parse(new TextDecoder().decode(raw ?? new Uint8Array()))
  } catch {
    return undefined
  }
  if (!isPlainObject(body) || Object.keys(body).some((key) => key !== "tags" && key !== "paths")) return undefined
  const { tags = [], paths = [] } = body
  if (!Array.isArray(tags) || !tags.every((tag) => typeof tag === "string")) return undefined
  if (!Array.isArray(paths)) return undefined
  const list: Revalidation["paths"] = []
  for (const entry of paths) {
    if (typeof entry === "string") list.push({ path: entry })
    else if (
      isPlainObject(entry) &&
      typeof entry.path === "string" &&
      Object.keys(entry).every((key) => key === "path" || key === "type")
    )
      list.push(entry as Revalidation["paths"][number])
    else return undefined
  }
  return { tags, paths: list }
}

async function answer(event: HamurEvent, token: string | undefined): Promise<Response> {
  const { request } = event
  if (request.method !== "POST") return failed(405, undefined, { allow: "POST" })
  const match = /^Bearer +(\S+) *$/i.exec(request.headers.get("authorization") ?? "")
  if (token === undefined || match === null || !timingSafeEqual(match[1]!, token))
    return json({ error: "Unauthorized" }, 401, { "www-authenticate": "Bearer" })
  let raw: Uint8Array | undefined
  try {
    raw = await readBodyBytes(event)
  } catch (error) {
    if (isHamurError(error)) return failed(error.status, error.message)
    throw error
  }
  const asked = revalidation(raw)
  if (!asked) return failed(400, SHAPE)
  const targets = asked.tags.length + asked.paths.length
  if (targets > MAX_TARGETS)
    return failed(400, `Expected at most ${MAX_TARGETS} tags and paths in one request (got ${targets})`)
  try {
    for (const tag of asked.tags) checkCacheTag(tag, true)
    for (const { path, type } of asked.paths) revalidationTag(path, type)
  } catch (error) {
    if (error instanceof DiagnosticError) return failed(400, error.text)
    throw error
  }
  try {
    await revalidateTag(asked.tags)
    for (const { path, type } of asked.paths) await revalidatePath(path, type)
  } catch (error) {
    void reportError(event, error, "cache")
    return failed(500)
  }
  return json({ revalidated: true, now: Date.now() }, 200)
}

/** `POST <path>` with `Authorization: Bearer <token>` runs `revalidateTag` and `revalidatePath`. */
export function createRevalidateEndpoint(options: RevalidateOptions): RevalidateEndpoint {
  const at = options.path ?? REVALIDATE_PATH
  return (event, path, token) => (path === at ? answer(event, token) : undefined)
}
