import { mkdir } from "node:fs/promises"
import { join } from "node:path"
import { listedPath } from "../app/client-paths.ts"
import { runtimeName } from "../presets/index.ts"
import { buildIdOf } from "../runtime/build-id.ts"
import { payloadId } from "../shared/app-id.ts"
import { deferredEntries, deferredIds } from "../shared/deferred.ts"
import { escapeHtml } from "../shared/escape.ts"
import { KEEP_PAYLOAD_TYPES, parse, stringify } from "../shared/serialize.ts"
import { payloadListPaths } from "./client-paths.ts"
import type { HamurContext } from "./context.ts"
import { assetsPath, publicPath } from "./asset-name.ts"
import { fileAddress, guardedApart } from "./guarded-apart.ts"

/** The value of a read this large or larger that two or more payload files hold is written once, as a payload part. */
export const PART_MIN_BYTES = 1024

/** A navigation reads payload files, and the build writes `_payloads.json`: a build, not `hamur dev`, with `ssr` on. */
export function readsPayloadFiles(options: HamurContext["options"]): boolean {
  return !options.dev && options.ssr === true
}

/**
 * `_payloads.json` names every page whose payload file holds something: a static build with `ssr: false`, whose fallback document answers pages that have none.
 * Under `app.history: "hash"` no navigation reads a file.
 */
export function listsEveryPayload(options: HamurContext["options"]): boolean {
  return (
    !options.dev && options.ssr === false && options.app.history !== "hash" && runtimeName(options.preset) === "static"
  )
}

/**
 * Writes `_payloads.json` at the root of the public output where a navigation reads payload files; `written` holds the payload
 * keys the prerender wrote a file for and `empty` those whose file holds nothing. The static preset reads a file for every URL, so
 * its `paths` is empty, but with `ssr: false` it holds `lookups`, the only pages a navigation looks up there, and there is no `empty`.
 */
export async function writePayloadList(
  hamur: HamurContext,
  written: Iterable<string>,
  empty: Iterable<string> = [],
  lookups: Iterable<string> = [],
): Promise<void> {
  const every = listsEveryPayload(hamur.options)
  if (!every && !readsPayloadFiles(hamur.options)) return
  const listed = every
    ? { paths: [...new Set(Array.from(lookups, listedPath))].sort(), empty: [] }
    : payloadListPaths(hamur.routeRules, written, empty, hamur.options.app.caseSensitive)
  const list = {
    buildId: hamur.buildId ?? (await buildIdOf(hamur.manifest)),
    paths: !every && runtimeName(hamur.options.preset) === "static" ? [] : listed.paths,
    ...(listed.empty.length ? { empty: listed.empty } : {}),
  }
  await Bun.write(join(hamur.options.outputDir, "public", "_payloads.json"), `${JSON.stringify(list)}\n`)
}

const NOTHING_KEYS = new Set(["route", "data", "state", "modules", "buildId"])

const emptyRecord = (value: unknown) =>
  typeof value === "object" && value !== null && !Array.isArray(value) && Object.keys(value).length === 0

/**
 * Whether the payload file `text` holds nothing the client reads: only the keys `route`, `data`, `state`, `modules` and `buildId`,
 * with `data` and `state` empty. Any other key, a later one too, makes it hold something.
 */
export function holdsNothing(text: string): boolean {
  let file: unknown
  try {
    file = parse(text, undefined, KEEP_PAYLOAD_TYPES)
  } catch {
    return false
  }
  return emptyPayload(file)
}

function emptyPayload(file: unknown): boolean {
  if (typeof file !== "object" || file === null) return false
  const { data, state } = file as Record<string, unknown>
  return Object.keys(file).every((key) => NOTHING_KEYS.has(key)) && emptyRecord(data) && emptyRecord(state)
}

type Values = Record<string, Record<string, unknown>>

type PayloadFile = Record<string, unknown> & {
  reads?: Values
  islands?: unknown
}

/** The hashes of payload parts, by the level and the name of the read. */
type PartNames = Record<string, Record<string, string>>

/** The opening tag of the payload script of a prerendered page. */
export const payloadOpen = (appId: string): string => `<script type="application/json" id="${payloadId(appId)}">`

const hashOf = (text: string) => new Bun.CryptoHasher("sha256").update(text).digest("hex").slice(0, 16)

interface ReadPart {
  level: string
  name: string
  text: string
  hash: string
}

/** The read values, of `values`, that hold an object another of them or `rest` holds too; the serializer writes one payload's shared objects once. */
function entangledValues(values: Iterable<unknown>, rest: object): Set<unknown> {
  const owners = new Map<object, unknown>()
  const entangled = new Set<unknown>()
  for (const root of new Set([...values, rest])) {
    const stack = [root]
    while (stack.length) {
      const item = stack.pop()
      if (typeof item !== "object" || item === null) continue
      const owner = owners.get(item)
      if (owner === root) continue
      if (owner !== undefined) {
        entangled.add(owner).add(root)
        continue
      }
      owners.set(item, root)
      if (item instanceof Map) for (const [key, entry] of item) stack.push(key, entry)
      else for (const entry of item instanceof Set ? item : Object.values(item)) stack.push(entry)
    }
  }
  return entangled
}

/**
 * The reads of `payload` whose value may become a part: of `PART_MIN_BYTES` or more, not lazy, and sharing no object with the rest of
 * the payload (a part would make two copies of it). Reads that are one value give one hash.
 */
function readParts({ reads = {}, ...rest }: PayloadFile): ReadPart[] {
  const holding = Object.entries(reads).flatMap(([level, values]) =>
    Object.entries(values).flatMap(([name, value]) => (value instanceof Promise ? [] : [{ level, name, value }])),
  )
  if (!holding.length) return []
  const entangled = entangledValues(
    holding.map(({ value }) => value),
    rest,
  )
  return holding.flatMap(({ level, name, value }) => {
    if (entangled.has(value)) return []
    const text = stringify(value, `payload.reads[${JSON.stringify(level)}][${JSON.stringify(name)}]`)
    return Buffer.byteLength(text) < PART_MIN_BYTES ? [] : [{ level, name, text, hash: hashOf(text) }]
  })
}

/** `payload` with the hash of each of `cut` in `parts`, in place of its value in `reads`. */
function withParts({ reads = {}, ...payload }: PayloadFile, cut: ReadPart[]) {
  const parts: PartNames = {}
  for (const { level, name, hash } of cut) {
    if (!Object.hasOwn(parts, level)) parts[level] = {}
    parts[level]![name] = hash
  }
  const isCut = (level: string, name: string) => Object.hasOwn(parts, level) && Object.hasOwn(parts[level]!, name)
  const left = Object.fromEntries(
    Object.entries(reads).flatMap(([level, values]) => {
      const kept = Object.entries(values).filter(([name]) => !isCut(level, name))
      return kept.length ? [[level, Object.fromEntries(kept)] as const] : []
    }),
  )
  return { ...payload, ...(Object.keys(left).length ? { reads: left } : {}), parts }
}

/**
 * Writes the value of a read that two or more of the payload files `names` (below the public output) hold byte for byte once, as
 * `<buildAssetsDir>payload/<hash>.json`, and writes each such file again with its hash in `parts` (level → read → hash) in its place.
 * `documents` maps a payload file to the prerendered page it was read from, which then links the same parts instead of inlining them.
 * A file that an access rule covers, alone or with its page, and that does not cover the parts, counts for none and keeps its values.
 * Returns the empty file names for the navigation list. Replacing reads with parts cannot make a payload empty.
 */
export async function writePayloadParts(
  hamur: HamurContext,
  names: Iterable<string>,
  documents: ReadonlyMap<string, string> = new Map(),
): Promise<Set<string>> {
  const empty = new Set<string>()
  const publicDir = join(hamur.options.outputDir, "public")
  const read = async (name: string) =>
    parse(await Bun.file(join(publicDir, name)).text(), undefined, KEEP_PAYLOAD_TYPES) as PayloadFile
  const apart = guardedApart(hamur)
  const beside = `/${assetsPath(hamur)}payload/x.json`
  const guarded = (name: string) =>
    [name, documents.get(name)].some((file) => file !== undefined && apart.path(fileAddress(file), beside))
  const holders = new Map<string, number>()
  const held = new Map<string, Set<string>>()
  for (const name of new Set(names)) {
    if (guarded(name)) {
      if (holdsNothing(await Bun.file(join(publicDir, name)).text())) empty.add(name)
      continue
    }
    const payload = await read(name)
    if (emptyPayload(payload)) empty.add(name)
    const hashes = new Set(readParts(payload).map(({ hash }) => hash))
    held.set(name, hashes)
    for (const hash of hashes) holders.set(hash, (holders.get(hash) ?? 0) + 1)
  }
  const shared = (hash: string) => holders.get(hash)! > 1
  const partsDir = join(publicDir, assetsPath(hamur), "payload")
  const written = new Set<string>()
  for (const [name, hashes] of held) {
    if (![...hashes].some(shared)) continue
    const payload = await read(name)
    const cut = readParts(payload).filter(({ hash }) => shared(hash))
    for (const { text, hash } of cut) {
      if (written.has(hash)) continue
      written.add(hash)
      await mkdir(partsDir, { recursive: true })
      await Bun.write(join(partsDir, `${hash}.json`), text)
    }
    const next = withParts(payload, cut)
    await Bun.write(
      join(publicDir, name),
      stringify(next, "payload", undefined, undefined, undefined, {
        ids: deferredIds(payload.reads),
      }),
    )
    const page = documents.get(name)
    if (page !== undefined) await linkParts(hamur, join(publicDir, page), next.parts)
  }
  return empty
}

/**
 * Rewrites the prerendered page `file` so that its payload names each of `parts` its reads hold byte for byte instead of
 * inlining it, with a `<link rel="preload" as="fetch">` per part in the head; a page with a deferred value, or of islands, is left as it is.
 */
async function linkParts(hamur: HamurContext, file: string, parts: PartNames): Promise<void> {
  const { appId, app } = hamur.options
  const html = await Bun.file(file).text()
  const open = payloadOpen(appId)
  const start = html.indexOf(open)
  const end = start === -1 ? -1 : html.indexOf("</script>", start + open.length)
  if (end === -1) return
  const payload = parse(html.slice(start + open.length, end), undefined, KEEP_PAYLOAD_TYPES, new Map()) as PayloadFile
  if (payload.islands === true) return
  if (deferredEntries(payload.reads ?? {}).length) return
  const linked = readParts(payload).filter(({ level, name, hash }) => parts[level]?.[name] === hash)
  if (!linked.length) return
  const crossOrigin = app.crossOrigin === "use-credentials" ? `="use-credentials"` : ""
  const preloads = [...new Set(linked.map(({ hash }) => hash))]
    .map(
      (hash) =>
        `<link rel="preload" as="fetch" href="${escapeHtml(`${publicPath(hamur)}payload/${hash}.json`)}" crossorigin${crossOrigin}>`,
    )
    .join("")
  const before = html.slice(0, start)
  const modules = before.indexOf('<link rel="modulepreload"')
  const at = modules === -1 ? before.indexOf("</head>") : modules
  await Bun.write(
    file,
    `${at === -1 ? before : `${before.slice(0, at)}${preloads}${before.slice(at)}`}${open}${stringify(withParts(payload, linked), "payload")}${html.slice(end)}`,
  )
}
