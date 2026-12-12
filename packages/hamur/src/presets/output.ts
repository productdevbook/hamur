import { existsSync } from "node:fs"
import { cp, rename } from "node:fs/promises"
import { join } from "node:path"
import type { HamurContext } from "../build/context.ts"
import { runtimeName } from "./index.ts"

/** Workers compatibility date written to `wrangler.json`; raised by hand when the runtime needs a newer one. */
export const COMPATIBILITY_DATE = "2026-09-01"

/** A platform project name from the app's `package.json` name: lowercase letters, digits and `-`. */
export async function projectName(hamur: HamurContext): Promise<string> {
  const pkg = await Bun.file(join(hamur.options.rootDir, "package.json"))
    .json()
    .catch(() => ({}))
  const raw = typeof pkg?.name === "string" ? pkg.name : ""
  const name = raw
    .replace(/^@[^/]*\//, "")
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 63)
  return name || "hamur-app"
}

export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)

/** `.output/server/bundles.json`, the page pattern to branch table; empty when the build made no branch. */
export async function serverBranches(hamur: HamurContext): Promise<Record<string, string>> {
  const file = Bun.file(join(hamur.options.outputDir, "server/bundles.json"))
  return (await file.exists()) ? ((await file.json()) as Record<string, string>) : {}
}

/** A page pattern as the patterns a platform routes: `:id` stays, `**:rest` is `**`, an optional last param adds the shorter path; a segment that mixes text and a param has none, so that page stays with the main function. */
export function branchPatterns(path: string): string[] {
  const patterns: string[] = []
  let prefix = ""
  const segments = path.split("/").filter(Boolean)
  for (const [index, segment] of segments.entries()) {
    const last = index === segments.length - 1
    if (segment.startsWith("**:")) return last ? [`${prefix}/**`] : []
    if (segment.startsWith(":") && segment.endsWith("?") && last) patterns.push(prefix || "/")
    else if (/[:?*]/.test(segment.replace(/^:/, ""))) return []
    prefix += `/${segment.startsWith(":") ? segment.replace(/\?$/, "") : segment}`
  }
  return [...patterns, prefix || "/"]
}

/** Each branch with the patterns of its pages. */
export function branchRoutes(table: Record<string, string>): Map<string, string[]> {
  const routes = new Map<string, string[]>()
  for (const [path, id] of Object.entries(table)) {
    const patterns = branchPatterns(path)
    if (patterns.length) routes.set(id, [...(routes.get(id) ?? []), ...patterns])
  }
  return routes
}

/** The folder for `app.baseURL` in a directory whose files a platform serves at their path there. */
export const belowBase = (dir: string, baseURL: string): string =>
  join(dir, ...baseURL.split("/").map(decodeURIComponent))

/** Copies `.output/public/` to `dir` below `app.baseURL`; what the platform reads stays at the root of `dir`. */
export async function copyPublicBelowBase(hamur: HamurContext, dir: string): Promise<void> {
  const below = belowBase(dir, hamur.options.app.baseURL)
  await cp(join(hamur.options.outputDir, "public"), below, { recursive: true })
  if (below === dir) return
  for (const name of ["_headers", "_redirects"])
    if (existsSync(join(below, name))) await rename(join(below, name), join(dir, name))
  // without a function, the platform answers a miss with it
  if (runtimeName(hamur.options.preset) === "static" && existsSync(join(below, "404.html")))
    await cp(join(below, "404.html"), join(dir, "404.html"))
}
