import { useStorage, type Storage } from "hamur/server"
import { refusedKeyText, storageMountDriver, storageMounts } from "hamur/server/internal"

/** The keys one answer lists at most. */
export const KEYS_MAX = 1000
/** The longest key or prefix the routes take. */
export const KEY_MAX_LENGTH = 512
/** The largest `PUT api/storage/item` body. */
export const ITEM_MAX_BYTES = 1024 * 1024

const JSON_HEADERS = {
  "content-type": "application/json",
  "cache-control": "no-store",
  "x-content-type-options": "nosniff",
}

export const answer = (body: unknown, status = 200, headers: Record<string, string> = {}): Response =>
  new Response(JSON.stringify(body), { status, headers: { ...JSON_HEADERS, ...headers } })

export const failure = (message: string, status: number, headers: Record<string, string> = {}): Response =>
  answer({ error: message }, status, headers)

export const wrongMethod = (name: string, methods: string): Response =>
  failure(`Devtools data route ${JSON.stringify(name)} answers ${methods}`, 405, { allow: methods })

/** What `devtools:storage` carries. */
export interface StorageChange {
  mount: string
  key: string
  op: "set" | "remove"
}

export type StoragePush = (change: StorageChange) => void

/** Posts to the dev runner, which sends it to the devtools sockets; this door runs only in the SSR process of `hamur dev`. */
export const postDevtoolsEvent = (event: string, data: unknown): void =>
  (globalThis as { process?: { send?: (message: unknown) => void } }).process?.send?.({ devtools: { event, data } })

export const postToRunner: StoragePush = (change) => postDevtoolsEvent("devtools:storage", change)

/** One `watch` per mount for the process, whatever the number of panels; stopped when the server closes. */
const watched = new Map<string, () => void>()

export function watchMount(mount: string, push: StoragePush): void {
  if (watched.has(mount)) return
  watched.set(
    mount,
    useStorage(mount).watch((event, key) => push({ mount, key, op: event === "update" ? "set" : "remove" })),
  )
}

/** Watches every mount there is now, so a new server process pushes changes before any panel asks for the mounts. */
export function watchMounts(push: StoragePush = postToRunner): void {
  for (const mount of storageMounts()) watchMount(mount, push)
}

export function unwatchMounts(): void {
  for (const stop of watched.values()) stop()
  watched.clear()
}

/** An item as the tab shows it: `raw` when its bytes are not a value `setItem` wrote, so a save writes bytes back with `setItemRaw`. */
export type ItemValue =
  | { type: "json"; value: unknown; raw?: true }
  | { type: "text"; value: string; raw?: true }
  | { type: "bytes"; value: string; raw?: true }

export const toHex = (bytes: Uint8Array): string =>
  Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("")

/** `undefined` unless `text` is pairs of hex digits (white space ignored). */
export function fromHex(text: string): Uint8Array | undefined {
  const clean = text.replace(/\s+/g, "")
  if (clean.length % 2 !== 0 || /[^0-9a-f]/i.test(clean)) return undefined
  const bytes = new Uint8Array(clean.length / 2)
  for (let index = 0; index < bytes.length; index++)
    bytes[index] = Number.parseInt(clean.slice(index * 2, index * 2 + 2), 16)
  return bytes
}

function rawValue(bytes: Uint8Array): ItemValue {
  try {
    return { type: "text", value: new TextDecoder("utf-8", { fatal: true }).decode(bytes), raw: true }
  } catch {
    return { type: "bytes", value: toHex(bytes), raw: true }
  }
}

export async function readItem(storage: Storage, key: string): Promise<ItemValue | undefined> {
  const bytes = await storage.getItemRaw(key)
  if (bytes === undefined) return undefined
  let value: unknown
  try {
    value = await storage.getItem(key)
  } catch {
    return rawValue(bytes)
  }
  if (value instanceof Uint8Array) return { type: "bytes", value: toHex(value) }
  if (typeof value === "string") return { type: "text", value }
  try {
    const json = JSON.stringify(value)
    return json === undefined ? rawValue(bytes) : { type: "json", value: JSON.parse(json) }
  } catch {
    return rawValue(bytes)
  }
}

/** Reads a `PUT` body `{ type, value, raw? }`, or the message of what is wrong with it. */
export function parseItem(body: unknown): ItemValue | string {
  if (typeof body !== "object" || body === null || Array.isArray(body))
    return 'The body must be { type: "json" | "text" | "bytes", value }'
  const { type, value, raw } = body as Record<string, unknown>
  if (raw !== undefined && raw !== true) return "raw must be true when it is given"
  const extra = raw ? { raw: true as const } : {}
  if (type === "json") return value === undefined ? "A json item needs a value" : { type, value, ...extra }
  if (type === "text")
    return typeof value === "string" ? { type, value, ...extra } : "A text item's value must be a string"
  if (type === "bytes") {
    if (typeof value !== "string" || fromHex(value) === undefined)
      return "A bytes item's value must be hex, two digits per byte"
    return { type, value, ...extra }
  }
  return 'type must be "json", "text" or "bytes"'
}

export async function writeItem(storage: Storage, key: string, item: ItemValue): Promise<void> {
  const bytes = item.type === "bytes" ? fromHex(item.value)! : undefined
  if (item.raw) {
    const encoded = bytes ?? new TextEncoder().encode(item.type === "text" ? item.value : JSON.stringify(item.value))
    return storage.setItemRaw(key, encoded)
  }
  return storage.setItem(key, bytes ?? item.value)
}

const CONTROL = /[\u0000-\u001f\u007f]/

/** A key or prefix from the query: refused when it is too long, holds a control character, or a `.` or `..` segment. */
function keyParam(url: URL, name: "key" | "prefix"): string | Response {
  const value = url.searchParams.get(name) ?? ""
  if (name === "key" && value === "") return failure("The key query parameter is missing", 400)
  if (value.length > KEY_MAX_LENGTH) return failure(`A storage ${name} is at most ${KEY_MAX_LENGTH} characters`, 400)
  if (CONTROL.test(value) || value.split(/[:/\\]+/).some((segment) => segment === "." || segment === ".."))
    return failure(`Invalid storage ${name} ${JSON.stringify(value)}`, 400)
  return value
}

function mountParam(url: URL): string | Response {
  const mount = url.searchParams.get("mount")
  if (!mount) return failure("The mount query parameter is missing", 400)
  if (!storageMounts().includes(mount)) return failure(`No storage mount ${JSON.stringify(mount)}`, 404)
  return mount
}

/** The router decodes escapes, so `/_hamur/devtool%73/…` reaches these handlers too; only the literal path is answered. */
export const literal = (request: Request, name: string): boolean =>
  new URL(request.url).pathname.endsWith(`/_hamur/devtools/api/${name}`)

/** A failed storage call: a refused key or a read-only mount is the caller's (400), anything else 500. */
const storageFailure = (error: unknown): Response => {
  const refused = refusedKeyText(error)
  return failure(
    refused ?? (error instanceof Error ? error.message : String(error)),
    refused !== undefined || error instanceof TypeError ? 400 : 500,
  )
}

/** `GET api/storage/mounts`: every mount with its driver; each one listed is watched from then on. */
export async function answerMounts(request: Request, push: StoragePush = postToRunner): Promise<Response> {
  if (!literal(request, "storage/mounts")) return answerUnknown(request)
  if (request.method !== "GET") return wrongMethod("storage/mounts", "GET")
  const rows: Array<{ mount: string; driver: string }> = []
  for (const mount of storageMounts()) {
    let driver = "custom"
    try {
      driver = (await storageMountDriver(mount))?.driver ?? driver
    } catch {}
    rows.push({ mount, driver })
    watchMount(mount, push)
  }
  return answer(rows)
}

/** `GET api/storage/keys?mount=<m>&prefix=<p>`: `{ keys, truncated }`, sorted, at most `KEYS_MAX`. */
export async function answerKeys(request: Request): Promise<Response> {
  if (!literal(request, "storage/keys")) return answerUnknown(request)
  if (request.method !== "GET") return wrongMethod("storage/keys", "GET")
  const url = new URL(request.url)
  const mount = mountParam(url)
  if (mount instanceof Response) return mount
  const prefix = keyParam(url, "prefix")
  if (prefix instanceof Response) return prefix
  try {
    const keys = (await useStorage(mount).getKeys(prefix)).sort()
    return answer({ keys: keys.slice(0, KEYS_MAX), truncated: keys.length > KEYS_MAX })
  } catch (error) {
    return storageFailure(error)
  }
}

export async function readBody(request: Request): Promise<unknown | Response> {
  if (Number(request.headers.get("content-length") ?? 0) > ITEM_MAX_BYTES)
    return failure(`The body is over ${ITEM_MAX_BYTES} bytes`, 413)
  const type = request.headers.get("content-type")?.split(";")[0]!.trim().toLowerCase()
  if (type !== "application/json") return failure("The body must be JSON", 400)
  const bytes = await request.arrayBuffer()
  if (bytes.byteLength > ITEM_MAX_BYTES) return failure(`The body is over ${ITEM_MAX_BYTES} bytes`, 413)
  try {
    return JSON.parse(new TextDecoder().decode(bytes))
  } catch {
    return failure("The body must be JSON", 400)
  }
}

/** `api/storage/item?mount=<m>&key=<k>`: GET the item, PUT `{ type, value, raw? }`, DELETE it (204). */
export async function answerItem(request: Request): Promise<Response> {
  if (!literal(request, "storage/item")) return answerUnknown(request)
  if (!["GET", "PUT", "DELETE"].includes(request.method)) return wrongMethod("storage/item", "GET, PUT, DELETE")
  const url = new URL(request.url)
  const mount = mountParam(url)
  if (mount instanceof Response) return mount
  const key = keyParam(url, "key")
  if (key instanceof Response) return key
  const storage = useStorage(mount)
  const missing = () => failure(`No item ${JSON.stringify(key)} in storage ${JSON.stringify(mount)}`, 404)
  try {
    if (request.method === "GET")
      return (await readItem(storage, key).then((item) => item && answer(item))) ?? missing()
    if (request.method === "DELETE") {
      if (!(await storage.hasItem(key))) return missing()
      await storage.removeItem(key)
      return new Response(null, { status: 204, headers: { "cache-control": "no-store" } })
    }
    const body = await readBody(request)
    if (body instanceof Response) return body
    const item = parseItem(body)
    if (typeof item === "string") return failure(item, 400)
    await writeItem(storage, key, item)
    return answer((await readItem(storage, key)) ?? null)
  } catch (error) {
    return storageFailure(error)
  }
}

/** Any other `api/<name>` that reached the server process: no module answers it. */
export function answerUnknown(request: Request): Response {
  const { pathname } = new URL(request.url)
  const at = pathname.indexOf("/_hamur/devtools/api/")
  const encoded = at === -1 ? pathname : pathname.slice(at + "/_hamur/devtools/api/".length)
  let name: string
  try {
    name = decodeURIComponent(encoded)
  } catch {
    name = encoded
  }
  return failure(`No devtools data route ${JSON.stringify(name)}`, 404)
}
