import { mkdir, readdir, readFile, writeFile } from "node:fs/promises"
import { dirname, join, relative, sep } from "node:path"
import type { HamurContext } from "hamur/kit"
import type { ResolvedI18nOptions } from "../types.ts"
import { keepMatcher } from "./drop.ts"
import { flattenMessages, mergeLocaleFiles, scanLocaleFiles } from "./messages.ts"
import { readKeys } from "./split.ts"
import { DiagnosticError } from "hamur/kit"
import { HAMUR_E5812 } from "../diagnostics/HAMUR_E5812.ts"
import { HAMUR_E5822 } from "../diagnostics/HAMUR_E5822.ts"
import { HAMUR_E5823 } from "../diagnostics/HAMUR_E5823.ts"
import { HAMUR_E5824 } from "../diagnostics/HAMUR_E5824.ts"
import { HAMUR_E5825 } from "../diagnostics/HAMUR_E5825.ts"
import { HAMUR_E5826 } from "../diagnostics/HAMUR_E5826.ts"

const SCANNED = /\.(?:ts|tsx|js|mjs|vue|svelte)$/
const KEY_ORDER = ["missing", "unused", "dynamic"] as const

export interface ExtractFlags {
  check: boolean
  prune: boolean
}

interface Place {
  file: string
  line: number
}

const here = (place: Place) => place.file + ":" + place.line
const slashes = (path: string) => path.split(sep).join("/")
const isObject = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value)

async function sourceFiles(dirs: string[]): Promise<string[]> {
  const files = new Set<string>()
  for (const dir of dirs) {
    const names = await readdir(dir, { recursive: true }).catch(() => [] as string[])
    for (const name of names) {
      if (SCANNED.test(name) && !name.split(sep).some((part) => part === "node_modules" || part.startsWith(".")))
        files.add(join(dir, name))
    }
  }
  return [...files].sort()
}

interface Catalog {
  path: string
  file: string
  json: Record<string, unknown>
  keys: string[]
  indent: string | number
  newline: boolean
}

async function readCatalog(path: string, rootDir: string): Promise<Catalog> {
  const file = slashes(relative(rootDir, path))
  const text = await readFile(path, "utf8")
  let json: unknown
  try {
    json = JSON.parse(text)
  } catch (error) {
    throw new DiagnosticError(HAMUR_E5812, { as: (error as Error).message }, { at: file })
  }
  const keys = Object.keys(flattenMessages(json, file))
  return {
    path,
    file,
    json: json as Record<string, unknown>,
    keys,
    indent: /^\{[ \t]*\r?\n([ \t]+)\S/.exec(text)?.[1] ?? 2,
    newline: text.endsWith("\n"),
  }
}

function insert(json: Record<string, unknown>, key: string, file: string): void {
  const parts = key.split(".")
  if (parts.some((part) => part === ""))
    throw new DiagnosticError(HAMUR_E5822, { key: JSON.stringify(key) }, { at: file })
  let node = json
  for (let i = 0; i < parts.length - 1; i++) {
    const next = node[parts[i]!]
    if (next === undefined) node = node[parts[i]!] = {} as Record<string, unknown>
    else if (isObject(next)) node = next
    else
      throw new DiagnosticError(
        HAMUR_E5823,
        {
          parts: JSON.stringify(parts.slice(0, i + 1).join(".")),
          key: JSON.stringify(key),
        },
        { at: file },
      )
  }
  const last = parts.at(-1)!
  if (Object.hasOwn(node, last)) throw new DiagnosticError(HAMUR_E5824, { key: JSON.stringify(key) }, { at: file })
  node[last] = key
}

/** Removes the leaf and every parent object it leaves empty. */
function remove(json: Record<string, unknown>, key: string): void {
  const parts = key.split(".")
  const chain: Record<string, unknown>[] = [json]
  for (const part of parts.slice(0, -1)) chain.push(chain.at(-1)![part] as Record<string, unknown>)
  delete chain.at(-1)![parts.at(-1)!]
  for (let i = chain.length - 1; i > 0 && Object.keys(chain[i]!).length === 0; i--) delete chain[i - 1]![parts[i - 1]!]
}

async function write(catalog: Catalog): Promise<void> {
  await mkdir(dirname(catalog.path), { recursive: true })
  await writeFile(catalog.path, JSON.stringify(catalog.json, null, catalog.indent) + (catalog.newline ? "\n" : ""))
}

/**
 * Prints the findings of `hamur i18n extract` to `out`, writes the catalogs and resolves to the exit code. `--check` with
 * `--prune`, and `--prune` with a dynamic key, reject.
 */
export async function extract(
  hamur: HamurContext,
  options: ResolvedI18nOptions,
  flags: ExtractFlags,
  out: (line: string) => void,
): Promise<number> {
  if (flags.check && flags.prune) throw new DiagnosticError(HAMUR_E5825, {})
  const { rootDir, srcDir, serverDir, layers } = hamur.options
  const local = layers.filter((layer) => !layer.rootDir.includes(sep + "node_modules" + sep))
  const codes = options.locales.map((locale) => locale.code)
  const used = new Map<string, Place>()
  const dynamic: Place[] = []
  for (const path of await sourceFiles([
    srcDir,
    serverDir,
    ...local.flatMap((layer) => [layer.srcDir, layer.serverDir]),
  ])) {
    const text = await readFile(path, "utf8")
    const read = readKeys(text, false)
    const file = slashes(relative(rootDir, path))
    const lineAt = (offset: number) => text.slice(0, offset).split("\n").length
    for (const [key, at] of read.positions) if (!used.has(key)) used.set(key, { file, line: lineAt(at) })
    if (read.at !== undefined) dynamic.push({ file, line: lineAt(read.at) })
  }

  const everywhere = await scanLocaleFiles([rootDir, ...layers.map((layer) => layer.rootDir)], codes)
  const own = await scanLocaleFiles([rootDir], codes)
  const defaultPath = join(rootDir, "locales", options.defaultLocale + ".json")
  const known = (await mergeLocaleFiles(everywhere.byCode.get(options.defaultLocale) ?? [], rootDir)).messages
  const missing = [...used].filter(([key]) => !Object.hasOwn(known, key)).map(([key, place]) => ({ key, ...place }))
  missing.sort((a, b) => (a.file < b.file ? -1 : a.file > b.file ? 1 : a.line - b.line))
  dynamic.sort((a, b) => (a.file < b.file ? -1 : a.file > b.file ? 1 : a.line - b.line))

  const catalogs: Catalog[] = []
  for (const code of codes)
    for (const path of own.byCode.get(code) ?? []) catalogs.push(await readCatalog(path, rootDir))
  const keep = options.keepKeys.map(keepMatcher)
  const unused =
    dynamic.length > 0
      ? []
      : catalogs.flatMap((catalog) =>
          catalog.keys
            .filter((key) => !used.has(key) && !keep.some((match) => match.test(key)))
            .map((key) => ({ catalog, key })),
        )

  for (const kind of KEY_ORDER) {
    if (kind === "missing") for (const entry of missing) out("missing  " + entry.key + "  " + here(entry))
    else if (kind === "unused") for (const { catalog, key } of unused) out("unused  " + key + "  " + catalog.file)
    else for (const place of dynamic) out("dynamic  " + here(place))
  }
  const skipped =
    dynamic.length > 0
      ? "; unused not reported: " + dynamic.length + " dynamic key" + (dynamic.length === 1 ? "" : "s")
      : ""
  out(
    missing.length +
      " missing, " +
      (dynamic.length > 0 ? "" : unused.length + " unused, ") +
      dynamic.length +
      " dynamic" +
      skipped,
  )

  if (flags.prune && dynamic.length > 0) throw new DiagnosticError(HAMUR_E5826, {})
  if (flags.check) return missing.length > 0 || unused.length > 0 ? 1 : 0

  if (missing.length > 0) {
    let target = catalogs.find((catalog) => catalog.path === defaultPath)
    if (!target) {
      target = {
        path: defaultPath,
        file: slashes(relative(rootDir, defaultPath)),
        json: {},
        keys: [],
        indent: 2,
        newline: true,
      }
      catalogs.push(target)
    }
    for (const { key } of missing) insert(target.json, key, target.file)
  }
  if (flags.prune) for (const { catalog, key } of unused) remove(catalog.json, key)
  const changed = new Set([
    ...(missing.length > 0 ? [defaultPath] : []),
    ...(flags.prune ? unused.map(({ catalog }) => catalog.path) : []),
  ])
  for (const catalog of catalogs) if (changed.has(catalog.path)) await write(catalog)
  return 0
}
