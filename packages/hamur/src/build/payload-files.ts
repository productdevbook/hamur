import { mkdir } from "node:fs/promises"
import { join } from "node:path"
import { runtimeName } from "../presets/index.ts"
import { buildIdOf } from "../runtime/build-id.ts"
import { deferredEntries, deferredIds } from "../shared/deferred.ts"
import { KEEP_PAYLOAD_TYPES, parse, stringify } from "../shared/serialize.ts"
import { payloadListPaths } from "./client-paths.ts"
import type { HamurContext } from "./context.ts"
import { assetsPath } from "./shared.ts"

/** Route data this large or larger that two or more payload files hold is written once, as a payload part. */
export const PART_MIN_BYTES = 1024

/** A navigation reads payload files where a server can answer instead: a build, not `hamur dev`, with `ssr` on and a runtime other than `static`. */
export function readsPayloadFiles(options: HamurContext["options"]): boolean {
  return !options.dev && options.ssr === true && runtimeName(options.preset) !== "static"
}

/** Writes `_payloads.json` at the root of the public output where a navigation reads payload files; `written` holds the app paths the prerender wrote one for. */
export async function writePayloadList(hamur: HamurContext, written: Iterable<string>): Promise<void> {
  if (!readsPayloadFiles(hamur.options)) return
  const list = { buildId: await buildIdOf(hamur.manifest), paths: payloadListPaths(hamur.routeRules, written) }
  await Bun.write(join(hamur.options.outputDir, "public", "_payloads.json"), `${JSON.stringify(list)}\n`)
}

type PayloadFile = Record<string, unknown> & { data?: Record<string, unknown> }

const hashOf = (text: string) => new Bun.CryptoHasher("sha256").update(text).digest("hex").slice(0, 16)

/** The routes of `data` whose text may become a part, with it: route data, not `$async`, of `PART_MIN_BYTES` or more, without a deferred value. */
function partTexts(data: Record<string, unknown> = {}): Array<{ route: string; text: string; hash: string }> {
  return Object.entries(data).flatMap(([route, value]) => {
    if (route.startsWith("$") || deferredEntries({ [route]: value }).length) return []
    const text = stringify(value, `payload.data[${JSON.stringify(route)}]`)
    return Buffer.byteLength(text) < PART_MIN_BYTES ? [] : [{ route, text, hash: hashOf(text) }]
  })
}

/**
 * Writes the data of a route that two or more of the payload files `names` (below the public output) hold byte for byte once, as
 * `<buildAssetsDir>payload/<hash>.json`, and writes each such file again with `parts` (route → hash) in place of that route's data.
 */
export async function writePayloadParts(hamur: HamurContext, names: Iterable<string>): Promise<void> {
  const publicDir = join(hamur.options.outputDir, "public")
  const read = async (name: string) =>
    parse(await Bun.file(join(publicDir, name)).text(), undefined, KEEP_PAYLOAD_TYPES) as PayloadFile
  const holders = new Map<string, number>()
  const held = new Map<string, Set<string>>()
  for (const name of new Set(names)) {
    const hashes = new Set(partTexts((await read(name)).data).map(({ hash }) => hash))
    held.set(name, hashes)
    for (const hash of hashes) holders.set(hash, (holders.get(hash) ?? 0) + 1)
  }
  const shared = (hash: string) => holders.get(hash)! > 1
  const partsDir = join(publicDir, assetsPath(hamur), "payload")
  const written = new Set<string>()
  for (const [name, hashes] of held) {
    if (![...hashes].some(shared)) continue
    const payload = await read(name)
    const data = { ...payload.data }
    const parts: Record<string, string> = {}
    for (const { route, text, hash } of partTexts(payload.data)) {
      if (!shared(hash)) continue
      delete data[route]
      parts[route] = hash
      if (written.has(hash)) continue
      written.add(hash)
      await mkdir(partsDir, { recursive: true })
      await Bun.write(join(partsDir, `${hash}.json`), text)
    }
    await Bun.write(
      join(publicDir, name),
      stringify({ ...payload, data, parts }, "payload", undefined, undefined, undefined, { ids: deferredIds(data) }),
    )
  }
}
