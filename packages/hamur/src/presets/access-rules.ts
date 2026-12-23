import { existsSync } from "node:fs"
import { cp, lstat, mkdir, readdir, readFile, realpath, rename, rm, rmdir, stat, unlink } from "node:fs/promises"
import { dirname, join, relative, sep } from "node:path"
import type { HamurContext } from "../build/context.ts"
import { scanPublicFiles } from "../build/client-paths.ts"
import { buildLogger } from "../log/index.ts"
import { accessRuleOf, everyRouteRule, type RouteRule } from "../shared/route-rules.ts"
import { isPublicPath } from "../shared/static.ts"
import { HAMUR_E2322 } from "../shared/diagnostics/server/HAMUR_E2322.ts"
import { runtimeName, serverTargetOf } from "./index.ts"
import { contentETag, VARIANTS } from "./public-assets.ts"
import type { Preset } from "./types.ts"
import { isEnvRef } from "../shared/env-ref.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"
import { builtInName } from "../storage/built-in.ts"

export async function prerenderedPaths(hamur: HamurContext): Promise<Set<string>> {
  const info = await Bun.file(join(hamur.options.outputDir, "hamur.json"))
    .json()
    .catch(() => ({}))
  return new Set(Array.isArray(info?.prerendered) ? info.prerendered : [])
}

type BasicAuthRule = Exclude<RouteRule["basicAuth"], false | undefined>

const basicAuthRules = (hamur: HamurContext): Array<[string, BasicAuthRule]> =>
  everyRouteRule(hamur.routeRules).flatMap(([pattern, rule]) =>
    rule.basicAuth ? [[pattern, rule.basicAuth] as [string, BasicAuthRule]] : [],
  )

/** The `basicAuth` rules a preset cannot run, or that name an entry `app/env.ts` does not declare, as build errors; a literal password as a warning. */
export function basicAuthProblems(hamur: HamurContext, preset: string): string[] {
  const problems: string[] = []
  const declared = new Set((hamur.env?.declarations ?? []).map(({ name }) => name))
  for (const [pattern, { password }] of basicAuthRules(hamur)) {
    if (runtimeName(preset) === "static")
      problems.push(`Route rule ${JSON.stringify(pattern)} basicAuth needs a server; the static preset has none`)
    else if (isEnvRef(password)) {
      if (!declared.has(password["~env"]))
        problems.push(
          `Route rule ${JSON.stringify(pattern)} basicAuth.password reads env ${JSON.stringify(password["~env"])}, which app/env.ts does not declare`,
        )
    } else
      buildLogger("hamur").warn(
        diagnostic("HAMUR_W2044", diagnostic("HAMUR_W2044", { pattern: JSON.stringify(pattern) })),
      )
  }
  return problems
}

/** A static build has no server to run an `ipRestriction` rule. */
export function ipRestrictionProblems(hamur: HamurContext, preset: string): string[] {
  if (runtimeName(preset) !== "static") return []
  return everyRouteRule(hamur.routeRules).flatMap(([pattern, rule]) =>
    rule.ipRestriction
      ? [`Route rule ${JSON.stringify(pattern)} ipRestriction needs a server; the static preset has none`]
      : [],
  )
}

/** The table module a server entry imports and the folder of the files it lists on a node target, both in `.output/server/`. */
export const GUARDED_MODULE = "guarded-files.mjs"
export const GUARDED_DIR = "guarded"

/** The presets whose platform serves `.output/public/` before the server: `serveStatic: false` and not a `static` runtime, and `aws-amplify`, whose manifest answers a file before the compute. */
export function withholdsGuardedFiles(preset: Pick<Preset, "runtime" | "serveStatic">): boolean {
  return preset.runtime === "aws-amplify" || (!preset.serveStatic && preset.runtime !== "static")
}

/** One file of the table: the fields of `StaticFile` but `open`, and on a browser target the file as base64. */
interface GuardedEntry {
  size: number
  mtimeMs: number
  etag?: string
  encodings?: string[]
  page?: true
  body?: string
}

const withheld = new WeakMap<HamurContext, string[]>()

/** The paths below the public directory that the last `withholdGuardedFiles` of this build moved into the server output. */
export const guardedPaths = (hamur: HamurContext): string[] => withheld.get(hamur) ?? []

/** The URL paths under `app.baseURL` that ask for a file of `guardedPaths`: an HTML file also answers without `.html` or `index.html`, with and without a trailing slash. */
export function guardedURLs(hamur: HamurContext): string[] {
  const base = hamur.options.app.baseURL.replace(/\/+$/, "")
  return guardedPaths(hamur).flatMap((path) => {
    const file = `${base}/${encodeURI(path)}`
    if (!path.endsWith(".html")) return [file]
    const page = file.replace(/(?:\/index)?\.html$/, "")
    return [file, page, `${page}/`]
  })
}

/** Writes `guarded-files.mjs` into `dir`: the default export maps a path below the public directory to its entry. */
export async function writeGuardedModule(dir: string, table: Record<string, GuardedEntry> = {}): Promise<void> {
  await Bun.write(join(dir, GUARDED_MODULE), `export default ${JSON.stringify(table)};\n`)
}

/** At most five of `paths`, then how many more there are. */
export const shown = (paths: string[]): string =>
  paths.length > 5 ? `${paths.slice(0, 5).join(", ")} and ${paths.length - 5} more` : paths.join(", ")

const holds = (dir: string, path: string): boolean =>
  `${path}${sep}`.startsWith(dir.endsWith(sep) ? dir : `${dir}${sep}`)

/** The `cp` filter for what a link at `path` points to, `target`, copied to `copy`: no file `public/` would not publish, no link to nothing and none to a directory it is in or its copy is written to. */
const linkedFiles = (path: string, target: string, copy: string) => async (source: string) => {
  if (source === target) return true
  const name = [path, ...relative(target, source).split(sep)].join("/")
  if (!isPublicPath(name)) {
    buildLogger("hamur").warn(diagnostic("HAMUR_W1185", diagnostic("HAMUR_W1185", { path: name })))
    return false
  }
  if (!(await lstat(source)).isSymbolicLink()) return true
  const real = await realpath(source).catch(() => undefined)
  if (real === undefined || holds(real, join(copy, relative(target, source)))) return false
  for (let above = dirname(source); above.length >= target.length; above = dirname(above))
    if ((await realpath(above)) === real) return false
  return true
}

/** Replaces each link below `publicDir` with a copy of what it points to, so every file a platform would upload through one is in the directory itself; a link to nothing or to a directory that holds it goes. */
async function replaceLinks(publicDir: string, dir = publicDir): Promise<void> {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) await replaceLinks(publicDir, path)
    if (!entry.isSymbolicLink()) continue
    const target = await realpath(path).catch(() => undefined)
    const copy = join(await realpath(dir), entry.name)
    await unlink(path)
    if (target === undefined || holds(target, copy)) continue
    const filter = linkedFiles(relative(publicDir, path).split(sep).join("/"), target, copy)
    await cp(target, path, { recursive: true, dereference: true, filter })
  }
}

/**
 * After the prerender and the compression of `public/`: every file of `.output/public/` that an `ipRestriction` or `basicAuth` rule
 * covers, decided as the server decides a request for it, and each precompressed variant of such a file, leaves the directory the
 * platform serves, and so does a directory it was the last file of. On a node target it moves to `.output/server/guarded/`; on a browser target its bytes go into the table. The
 * table is written on every run, empty when nothing is guarded, beside the vercel edge bundle too when there is one.
 */
export async function withholdGuardedFiles(
  hamur: HamurContext,
  preset: Pick<Preset, "name">,
  pages: ReadonlySet<string> = new Set(),
): Promise<void> {
  const { outputDir } = hamur.options
  const publicDir = join(outputDir, "public")
  const serverDir = join(outputDir, "server")
  const edgeDir = join(outputDir, "server-edge")
  const browser = serverTargetOf(hamur.options) === "browser"
  const edge = existsSync(edgeDir)
  const ruleOf = accessRuleOf(hamur.routeRules, hamur.options.app.caseSensitive)
  if (!ruleOf.empty) await replaceLinks(publicDir)
  const files = ruleOf.empty ? [] : await scanPublicFiles(publicDir)
  const rules = new Map<string, { pattern: string; key: string; paths: string[] }>()
  const guarded = new Set<string>()
  const variantOfGuarded = (file: string) =>
    VARIANTS.some(([, suffix]) => file.endsWith(suffix) && guarded.has(file.slice(0, -suffix.length)))
  // sorted, so a file comes before its variants
  for (const file of files) {
    if (variantOfGuarded(file)) {
      guarded.add(file)
      continue
    }
    const found = ruleOf(file.split("/").map(encodeURIComponent).join("/"))
    if (found === undefined) continue
    guarded.add(file)
    const id = `${found.pattern} ${found.key}`
    if (!rules.has(id)) rules.set(id, { pattern: found.pattern, key: found.key, paths: [] })
    rules.get(id)!.paths.push(file)
  }
  const table: Record<string, GuardedEntry> = {}
  const edgeTable: Record<string, GuardedEntry> = {}
  for (const file of [...guarded].toSorted()) {
    const path = file.slice(1)
    const from = join(publicDir, ...path.split("/"))
    const bytes = new Uint8Array(await readFile(from))
    const { mtimeMs } = await stat(from)
    const entry: GuardedEntry = variantOfGuarded(file)
      ? { size: bytes.length, mtimeMs }
      : {
          size: bytes.length,
          mtimeMs,
          etag: contentETag(bytes),
          encodings: VARIANTS.filter(([, suffix]) => guarded.has(`${file}${suffix}`)).map(([coding]) => coding),
          ...(pages.has(path) ? { page: true as const } : {}),
        }
    const body = browser || edge ? Buffer.from(bytes).toString("base64") : undefined
    table[path] = browser ? { ...entry, body } : entry
    if (edge) edgeTable[path] = { ...entry, body }
    if (browser) await rm(from)
    else {
      const to = join(serverDir, GUARDED_DIR, ...path.split("/"))
      await mkdir(dirname(to), { recursive: true })
      await rename(from, to)
    }
    for (let dir = dirname(from); dir !== publicDir && !(await readdir(dir)).length; dir = dirname(dir))
      await rmdir(dir)
  }
  await writeGuardedModule(serverDir, table)
  if (edge) await writeGuardedModule(edgeDir, edgeTable)
  withheld.set(hamur, Object.keys(table))
  for (const { pattern, key, paths } of rules.values())
    buildLogger("hamur").info(
      `Route rule ${JSON.stringify(pattern)} ${key} guards ${paths.length === 1 ? "1 public file; the server answers it" : `${paths.length} public files; the server answers them`} after the rule, not the ${preset.name} platform: ${shown(paths)}`,
    )
}

const rateLimitPatterns = (hamur: HamurContext): string[] =>
  everyRouteRule(hamur.routeRules).flatMap(([pattern, rule]) => (rule.rateLimit ? [pattern] : []))

/** A static build has no server, so a `rateLimit` rule does nothing there. */
export function rateLimitIgnored(hamur: HamurContext, preset: string): void {
  if (runtimeName(preset) !== "static") return
  for (const pattern of rateLimitPatterns(hamur))
    buildLogger("hamur").warn(
      diagnostic("HAMUR_W2046", diagnostic("HAMUR_W2046", { pattern: JSON.stringify(pattern) })),
    )
}

/** Only vercel and netlify run a `function` rule; one warning per rule elsewhere. */
export function functionRuleIgnored(hamur: HamurContext, preset: string): void {
  if (preset === "vercel" || preset === "netlify") return
  const keys = new Set(everyRouteRule(hamur.routeRules).flatMap(([pattern, rule]) => (rule.function ? [pattern] : [])))
  for (const pattern of keys)
    buildLogger("hamur").warn(
      diagnostic("HAMUR_W2047", diagnostic("HAMUR_W2047", { pattern: JSON.stringify(pattern), preset, detail: "" })),
    )
}

async function bundleHasStep(dir: string): Promise<boolean> {
  const files = await readdir(dir, { recursive: true }).catch(() => [] as string[])
  for (const file of files)
    if (file.endsWith(".mjs") && (await Bun.file(join(dir, file)).text()).includes(HAMUR_E2322.message)) return true
  return false
}

/** On a preset without one long-lived process, a `ratelimit` mount in memory counts per isolate or instance; warns once when a rule or the step uses it. */
export async function rateLimitInMemory(hamur: HamurContext, platform: string): Promise<void> {
  const mount = hamur.options.storage.ratelimit
  if (mount && builtInName(mount) !== "memory") return
  if (!rateLimitPatterns(hamur).length && !(await bundleHasStep(join(hamur.options.outputDir, "server")))) return
  const alone = platform.startsWith("cloudflare") ? "each isolate counts alone" : "each instance counts alone"
  buildLogger("hamur").warn(diagnostic("HAMUR_W2048", diagnostic("HAMUR_W2048", { platform, alone })))
}

/** What the platform ends or refuses before the function's own `bodyLimit` or `timeout` is reached. */
export function warnPlatformLimits(hamur: HamurContext, platform: "vercel" | "netlify"): void {
  const configured = hamur.options.vercel.functions.maxDuration
  const duration = platform === "netlify" ? 60 : typeof configured === "number" ? configured : 300
  for (const [pattern, rule] of everyRouteRule(hamur.routeRules)) {
    if (platform === "vercel" && typeof rule.bodyLimit === "number" && rule.bodyLimit > 4_500_000) {
      buildLogger("hamur").warn(
        diagnostic("HAMUR_W2049", diagnostic("HAMUR_W2049", { pattern: JSON.stringify(pattern) })),
      )
    }
    if (typeof rule.timeout === "number" && rule.timeout >= duration) {
      buildLogger("hamur").warn(
        diagnostic(
          "HAMUR_W2050",
          diagnostic("HAMUR_W2050", { pattern: JSON.stringify(pattern), timeout: rule.timeout, platform, duration }),
        ),
      )
    }
  }
}
