import { DiagnosticError } from "../../shared/diagnostic-link.ts"
import { HAMUR_E2260 } from "../../shared/diagnostics/server/HAMUR_E2260.ts"
import { createError, isHamurError } from "../../app/error.ts"
import { parse } from "../../shared/serialize.ts"
import { readBodyBytes } from "../body.ts"
import type { HamurEvent } from "../event.ts"
import {
  announce,
  clearing,
  dropRecord,
  isReadOnlyError,
  keepExpiry,
  recordedExpiry,
  type StorageDriver,
  withMountDriver,
} from "./index.ts"
import { normalizeKey } from "./keys.ts"

export interface StorageAccess {
  key: string
  type: "read" | "write"
  prefix: boolean
  meta: boolean
}

export interface StorageHandlerOptions {
  authorize: (event: HamurEvent, access: StorageAccess) => unknown
}

export type StorageHandler = (event: HamurEvent, key?: string | readonly string[]) => Promise<Response>

export const EXPIRES_HEADER = "x-hamur-expires"

const ITEM_METHODS = ["GET", "HEAD", "PUT", "DELETE"]
const PREFIX_METHODS = ["GET", "HEAD", "DELETE"]
const BYTES = "application/octet-stream"
const MAX_KEY_BYTES = 1024
const MAX_MARKS = 3

interface Target {
  key: string
  stored: string
  marks: number
}

interface Upload {
  bytes: Uint8Array
  expires: number | undefined
}

const encoder = new TextEncoder()
const badRequest = (message: string) => createError({ status: 400, message })

function refuse(event: HamurEvent, allow: string[]): never {
  event.response.headers.set("allow", allow.join(", "))
  throw createError({ status: 405 })
}

function normalized(given: string, prefix: boolean): string {
  try {
    return normalizeKey(given, prefix)
  } catch (error) {
    throw badRequest((error as DiagnosticError).text)
  }
}

function targetOf(given: string, prefix: boolean): Target {
  const length = encoder.encode(given).byteLength
  if (length > MAX_KEY_BYTES) throw badRequest(`A storage key must be at most ${MAX_KEY_BYTES} bytes (got ${length})`)
  const stored = normalized(given, prefix)
  if (prefix) {
    if (stored.endsWith("$"))
      throw badRequest(`Invalid storage prefix ${JSON.stringify(given)}: a prefix must not end in "$"`)
    return { key: stored, stored, marks: 0 }
  }
  const key = stored.replace(/\$+$/, "")
  const marks = stored.length - key.length
  if (marks > MAX_MARKS || key === "" || key.endsWith(":"))
    throw badRequest(`Invalid storage key ${JSON.stringify(given)}: only <key>$, <key>$$ and <key>$$$ may end in "$"`)
  return { key, stored, marks }
}

function expiresOf(event: HamurEvent): number | undefined {
  const given = event.request.headers.get(EXPIRES_HEADER)
  if (given === null) return undefined
  const expires = /^[1-9]\d*$/.test(given) ? Number(given) : Number.NaN
  if (!Number.isSafeInteger(expires))
    throw badRequest(`${EXPIRES_HEADER} must be a time in ms since the epoch (got ${JSON.stringify(given)})`)
  return expires
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)

function checkMetadata(key: string, bytes: Uint8Array): void {
  let record: unknown
  try {
    record = parse(new TextDecoder().decode(bytes))
  } catch {}
  const valid =
    isRecord(record) &&
    isRecord(record.fields) &&
    (record.expires === undefined || Number.isSafeInteger(record.expires)) &&
    Object.keys(record).every((name) => name === "fields" || name === "expires")
  if (!valid)
    throw badRequest(
      `Invalid metadata for ${JSON.stringify(key)}: the body must be a serialized { fields, expires? } record`,
    )
}

async function uploadOf(event: HamurEvent, { key, marks }: Target): Promise<Upload> {
  const expires = expiresOf(event)
  const bytes = (await readBodyBytes(event)) ?? new Uint8Array(0)
  if (marks === 1) checkMetadata(key, bytes)
  return { bytes, expires }
}

const headersOf = (expires: number | undefined, extra: Record<string, string> = {}) => ({
  "cache-control": "no-store",
  ...extra,
  ...(expires === undefined ? {} : { [EXPIRES_HEADER]: String(expires) }),
})

async function serve(
  driver: StorageDriver,
  method: string,
  prefix: boolean,
  target: Target,
  upload: Upload | undefined,
): Promise<Response> {
  const { stored, marks } = target
  if (prefix) {
    const below = stored && `${stored}:`
    if (method === "DELETE") {
      await clearing(driver, below, () => driver.clear(below))
      return new Response(null, { status: 204 })
    }
    const body = method === "HEAD" ? null : JSON.stringify(await driver.getKeys(below))
    return new Response(body, { headers: headersOf(undefined, { "content-type": "application/json; charset=utf-8" }) })
  }
  if (upload) {
    await driver.setItem(stored, upload.bytes, upload.expires)
    if (marks === 0 && !driver.getMeta) await keepExpiry(driver, stored, upload.expires)
    if (marks <= 1) announce(driver, "update", target.key)
    return new Response(null, { status: 204 })
  }
  if (method === "DELETE") {
    if (marks === 1 && !driver.getMeta) await dropRecord(driver, target.key)
    else await driver.removeItem(stored)
    if (marks === 0) announce(driver, "remove", target.key)
    else if (marks === 1) announce(driver, "update", target.key)
    return new Response(null, { status: 204 })
  }
  const meta = driver.getMeta ? await driver.getMeta(stored) : {}
  const bytes = meta && (method === "GET" || meta.size === undefined) ? await driver.getItem(stored) : undefined
  const size = meta?.size ?? bytes?.byteLength
  if (!meta || size === undefined || (method === "GET" && !bytes)) throw createError({ status: 404 })
  const expires = driver.getMeta ? meta.expires : marks === 0 ? await recordedExpiry(driver, stored) : undefined
  if (method === "HEAD")
    return new Response(null, {
      headers: headersOf(expires, { "content-type": BYTES, "content-length": String(size) }),
    })
  return new Response(bytes as Uint8Array<ArrayBuffer>, { headers: headersOf(expires, { "content-type": BYTES }) })
}

export function createStorageHandler(mount: string, options: StorageHandlerOptions): StorageHandler {
  if (typeof options?.authorize !== "function") throw new DiagnosticError(HAMUR_E2260, {})
  const { authorize } = options

  return async (event, key) => {
    const given = key === undefined ? "" : typeof key === "string" ? key : key.join("/")
    const prefix = given === "" || given.endsWith("/") || event.url.pathname.endsWith("/")
    const method = event.method.toUpperCase()
    const allowed = prefix ? PREFIX_METHODS : ITEM_METHODS
    if (!allowed.includes(method)) refuse(event, allowed)
    const target = targetOf(given, prefix)
    const type = method === "GET" || method === "HEAD" ? "read" : "write"
    let granted: unknown
    try {
      granted = await authorize(event, { key: target.key, type, prefix, meta: target.marks > 0 })
    } catch (error) {
      throw isHamurError(error) ? error : createError({ status: 401 })
    }
    if (granted !== undefined && granted !== true) throw createError({ status: 403 })
    const upload = method === "PUT" ? await uploadOf(event, target) : undefined
    try {
      return await withMountDriver(mount, (driver) => serve(driver, method, prefix, target, upload))
    } catch (error) {
      if (isReadOnlyError(error)) throw createError({ status: 403, message: error.message })
      throw error
    }
  }
}
