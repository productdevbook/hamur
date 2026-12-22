import { cp, readdir, rm, rmdir } from "node:fs/promises"
import { join, relative } from "node:path"
import type { HamurContext } from "../build/context.ts"
import { scheduledTaskTable } from "../build/tasks.ts"
import { hasCopiedServerAssets } from "../build/server-assets.ts"
import { buildLogger } from "../log/index.ts"
import { GUARDED_DIR, guardedPaths, guardedURLs, rateLimitInMemory, warnPlatformLimits } from "./access-rules.ts"
import { isPlainObject, merge } from "../shared/merge.ts"
import { slashPath } from "../shared/slash-path.ts"
import { diagnostic, DiagnosticError } from "../shared/diagnostics/index.ts"
import { everyRouteRule } from "../shared/route-rules.ts"
import { MIN_NODE_MAJOR } from "../shared/runtimes.ts"
import { reportGuardedIsr } from "./isr-access.ts"
import { publicExclusions } from "./pages-routes.ts"
import { serverBranches, branchRoutes, copyPublicBelowBase } from "./output.ts"
import { globsIntersect, pathGlob, pageGlobs, workerEndpoints } from "./cloudflare-output.ts"
import { functionRules } from "./vercel-output.ts"
import { writeRuleFiles } from "./rule-files.ts"

/** `images` into `.netlify/v1/config.json`, which other tools write too: the file's other keys stay, Hamur's image keys win, an empty `images` writes nothing. */
export async function writeNetlifyConfig(hamur: HamurContext): Promise<void> {
  const { images } = hamur.options.netlify.config
  if (!images || !Object.keys(images).length) return
  const path = join(hamur.options.rootDir, ".netlify/v1/config.json")
  let existing: Record<string, unknown> = {}
  if (await Bun.file(path).exists()) {
    const parsed: unknown = await Bun.file(path)
      .json()
      .catch(() => undefined)
    if (!isPlainObject(parsed))
      throw new DiagnosticError(
        "HAMUR_E2143",
        diagnostic("HAMUR_E2143", { path: slashPath(relative(hamur.options.rootDir, path)) }),
      )
    existing = parsed
  }
  const merged = { ...existing, images: merge(images, isPlainObject(existing.images) ? existing.images : {}) }
  await Bun.write(path, `${JSON.stringify(merged, null, 2)}\n`)
}

/** A rule pattern as Netlify `path` values; `/x/**` is `/x` and `/x/*`. */
function netlifyPaths(pattern: string): string[] {
  const segments = pattern.split("/")
  const last = segments.at(-1)!
  if (!last.startsWith("**")) return [pattern]
  const prefix = segments.slice(0, -1).join("/")
  return [prefix || "/", `${prefix}/*`]
}

/** `dist/` (public files and `_headers`/`_redirects`) and the self-contained Functions v2 function `.netlify/v1/functions/server/`. */
export async function finalizeNetlify(hamur: HamurContext): Promise<void> {
  await rateLimitInMemory(hamur, "netlify")
  warnPlatformLimits(hamur, "netlify")
  reportGuardedIsr(hamur, "netlify")
  const { rootDir, outputDir } = hamur.options
  const dist = join(rootDir, "dist")
  await rm(dist, { recursive: true, force: true })
  await copyPublicBelowBase(hamur, dist)
  await writeRuleFiles(hamur, dist)
  await writeNetlifyConfig(hamur)
  const func = join(rootDir, ".netlify/v1/functions/server")
  await rm(func, { recursive: true, force: true })
  await cp(join(outputDir, "server"), join(func, "app"), { recursive: true })
  // Netlify runs a function that names no version on the Node of the build, or on 24
  const own: Record<string, unknown> = { nodeVersion: String(MIN_NODE_MAJOR), ...hamur.options.netlify.functions }
  // files the function reads from disk, which Netlify's bundler does not find by the imports
  const read = [
    ...((await hasCopiedServerAssets(hamur)) ? ["assets"] : []),
    ...(guardedPaths(hamur).length ? [GUARDED_DIR] : []),
  ]
  const ownIncluded = Array.isArray(own.includedFiles) ? (own.includedFiles as string[]) : []
  const included = read.length
    ? { includedFiles: [...new Set([...ownIncluded, ...read.map((dir) => `app/${dir}/**`)])] }
    : {}
  const config = { ...own, ...included, path: "/*", preferStatic: true }
  await Bun.write(
    join(func, "server.mjs"),
    `export { default } from "./app/index.mjs";\nexport const config = ${JSON.stringify(config)};\n`,
  )
  const functions = join(rootDir, ".netlify/v1/functions")
  for (const file of await readdir(functions))
    if (/^hamur-(?:cron-\d+|branch-[a-z][a-z0-9-]*|fn-[0-9a-f]{8})\.mjs$/.test(file)) await rm(join(functions, file))
  const { path: _path, preferStatic: _preferStatic, ...cronOwn } = own
  const cronIncluded = read.length
    ? { includedFiles: [...new Set([...ownIncluded, ...read.map((dir) => `server/app/${dir}/**`)])] }
    : {}
  for (const [n, entry] of scheduledTaskTable(hamur).entries()) {
    const source = [
      'import app from "./server/app/index.mjs";',
      `export const config = ${JSON.stringify({ ...cronOwn, ...cronIncluded, schedule: entry.schedule })};`,
      `export default async () => (await app.scheduled(${n}), new Response(null, { status: 204 }));`,
      "",
    ].join("\n")
    await Bun.write(join(functions, `hamur-cron-${n}.mjs`), source)
  }
  const base = hamur.options.app.baseURL.replace(/\/+$/, "")
  for (const [id, patterns] of branchRoutes(await serverBranches(hamur))) {
    const paths = [
      ...new Set(
        patterns.flatMap((pattern) =>
          pattern.endsWith("/**") ? [pattern.slice(0, -3) || "/", `${pattern.slice(0, -2)}*`] : [pattern],
        ),
      ),
    ].map((path) => `${base}${path}`)
    const source = [
      'export { default } from "./server/app/index.mjs";',
      `export const config = ${JSON.stringify({ ...own, ...cronIncluded, path: paths, preferStatic: true })};`,
      "",
    ].join("\n")
    await Bun.write(join(functions, `hamur-branch-${id}.mjs`), source)
  }
  const { groups, skipped } = functionRules(hamur)
  for (const { hash, setting, patterns } of groups) {
    if (setting.runtime === "edge") {
      buildLogger("hamur").warn(
        diagnostic(
          "HAMUR_W2071",
          diagnostic("HAMUR_W2071", {
            patterns: patterns.map((pattern) => JSON.stringify(pattern)).join(", "),
          }),
        ),
      )
      continue
    }
    const { maxDuration: _maxDuration, memory, regions } = setting
    const mapped = {
      ...(memory === undefined ? {} : { memory }),
      ...(regions?.[0] === undefined ? {} : { region: regions[0] }),
    }
    const paths = [...new Set(patterns.flatMap(netlifyPaths))].map((path) => `${base}${path}`)
    const source = [
      'export { default } from "./server/app/index.mjs";',
      `export const config = ${JSON.stringify({ ...cronOwn, ...cronIncluded, ...mapped, path: paths, preferStatic: true })};`,
      "",
    ].join("\n")
    await Bun.write(join(functions, `hamur-fn-${hash}.mjs`), source)
  }
  for (const [pattern, rule] of everyRouteRule(hamur.routeRules)) {
    if (rule.function?.maxDuration !== undefined)
      buildLogger("hamur").warn(
        diagnostic("HAMUR_W2072", diagnostic("HAMUR_W2072", { pattern: JSON.stringify(pattern) })),
      )
  }
  for (const warning of skipped) buildLogger("hamur").warn(diagnostic("HAMUR_W2047", warning))
  const legacy = join(rootDir, ".netlify/functions-internal")
  await rm(join(legacy, "server.mjs"), { force: true })
  await rmdir(legacy).catch((error: NodeJS.ErrnoException) => {
    if (error.code !== "ENOENT" && error.code !== "ENOTEMPTY") throw error
  })
}

/** The public files as the paths Netlify's static layer answers: a page file also answers at its directory and without `.html`. */
function netlifyServed(files: string[]): string[] {
  return files.flatMap((file) => {
    if (file.endsWith("/index.html"))
      return [file, file.slice(0, -"index.html".length), file.slice(0, -"/index.html".length) || "/"]
    return file.endsWith(".html") ? [file, file.slice(0, -".html".length)] : [file]
  })
}

/** The most `excludedPath` entries one edge function gets; the page states no limit, so this is a bound that keeps the list readable. */
export const EDGE_EXCLUDED_LIMIT = 100

const EDGE_EXCLUDED_LENGTH = 200

/** `excludedPath` of the Edge Function: the public files, collapsed by directory past `EDGE_EXCLUDED_LIMIT` entries, never a path the app answers (its pages, handlers, the files under an access rule and the `/_hamur/` endpoints). */
export function edgeExcludedPaths(hamur: HamurContext, files: string[]): { paths: string[]; warnings: string[] } {
  const base = hamur.options.app.baseURL.replace(/\/+$/, "")
  const routes = [
    ...pageGlobs(hamur.routes),
    ...hamur.serverRoutes.map((route) => pathGlob(route.path)),
    ...workerEndpoints(hamur),
  ].map((path) => `${base}${path}`)
  const guarded = guardedURLs(hamur)
  const found = publicExclusions({
    files: netlifyServed(files),
    home: `${base}/`,
    routes,
    room: EDGE_EXCLUDED_LIMIT,
    blocked: (glob) => guarded.some((path) => globsIntersect(glob, path)),
    length: EDGE_EXCLUDED_LENGTH,
  })
  const warnings = [
    ...found.tooLong.map(
      (path) =>
        `excludedPath leaves out ${path}: it is over ${EDGE_EXCLUDED_LENGTH} characters; the Edge Function answers it`,
    ),
    ...(found.cut
      ? [
          `excludedPath lists ${EDGE_EXCLUDED_LIMIT} of ${found.cut} public path rules; the Edge Function answers the rest`,
        ]
      : []),
  ]
  return { paths: found.rules, warnings }
}
