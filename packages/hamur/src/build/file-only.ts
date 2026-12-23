import { existsSync, realpathSync } from "node:fs"
import { readdir, stat } from "node:fs/promises"
import { join, resolve } from "node:path"
import { FORM_KEY } from "../app/form.ts"
import { locationHref, type RouteLocation } from "../app/location.ts"
import { answeredByChild } from "../app/routes.ts"
import { getPreset, runtimeName } from "../presets/index.ts"
import { createRouter } from "../router/router.ts"
import { expandOptional } from "../router/pattern.ts"
import type { RouteRecord } from "../scan/types.ts"
import {
  cachesAnswers,
  createRouteRules,
  isrSeconds,
  splitRuleKey,
  type RouteRule,
  type RuleEntry,
} from "../shared/route-rules.ts"
import { HAMUR_E2485 } from "../shared/diagnostics/server/HAMUR_E2485.ts"
import { staticCandidates } from "../shared/static.ts"
import type { HamurContext } from "./context.ts"
import { doorTable } from "./functions.ts"
import { servesTenants } from "../kit/context.ts"
import { payloadOpen } from "./payload-files.ts"
import { formActions, isDynamicPage, linkPath, ORIGIN, pageUrl, type PrerenderResult } from "./prerender.ts"

/** The module a file-only record's page and load file point at in the trimmed server build. */
export const FILE_ONLY_MODULE = join(import.meta.dir, "../shared/file-only.ts")

export interface FileOnlyPages {
  /** The records whose page and load modules the deployed server bundle leaves out. */
  records: Set<RouteRecord>
  /** Each prerendered page that stays in the server bundle, with why, sorted by path. */
  kept: Array<{ path: string; reason: string }>
}

/** What the prerender wrote: the paths, each page's status and file, and the paths with a payload file. */
export type WrittenPages = Pick<PrerenderResult, "pages" | "payloads">

const trimming = new WeakMap<HamurContext, Set<RouteRecord>>()

/** Whether the server build running now leaves `route`'s page and load modules out. */
export function isFileOnly(hamur: HamurContext, route: RouteRecord): boolean {
  return trimming.get(hamur)?.has(route) ?? false
}

/** Whether the server build running now is the `trim` phase's. */
export function trimsServer(hamur: HamurContext): boolean {
  return trimming.has(hamur)
}

/** Runs `build` with `records` left out of `#hamur/routes` (server target) and the server bundle branches. */
export async function withFileOnly<T>(
  hamur: HamurContext,
  records: Set<RouteRecord>,
  build: () => Promise<T>,
): Promise<T> {
  trimming.set(hamur, records)
  try {
    return await build()
  } finally {
    trimming.delete(hamur)
  }
}

/** Whether a preset's server can answer a page's file: it serves `.output/public` itself, or reaches it through the `ASSETS` binding. */
export function servesPageFiles(hamur: HamurContext): boolean {
  const preset = getPreset(hamur.options.preset)
  return !preset.prerender && (preset.serveStatic || runtimeName(hamur.options.preset) === "cloudflare")
}

const holdsInput = (inputs: Bun.BuildMetafile["outputs"][string]["inputs"], match: (input: string) => boolean) =>
  Object.entries(inputs).some(([input, { bytesInOutput }]) => bytesInOutput > 0 && match(input))

/** The calls of `hamur/server` that render a prerendered page at request time. */
export type OnDemandCall = "useDraftMode" | "bypassCache"

/** The call that renders prerendered pages at request time which the server build written to `outdir` holds; `null` when it holds none. */
export async function onDemandCall(
  metafile: Bun.BuildMetafile,
  rootDir: string,
  outdir: string,
): Promise<OnDemandCall | null> {
  if (await holdsDraftMode(metafile, rootDir, outdir)) return "useDraftMode"
  return (await holdsBypassCache(metafile, outdir)) ? "bypassCache" : null
}

/** Whether an output with bytes of the cache module holds the body of `bypassCache`, told by its own error text; every server holds the module. */
async function holdsBypassCache(metafile: Bun.BuildMetafile, outdir: string): Promise<boolean> {
  for (const [path, output] of Object.entries(metafile.outputs)) {
    if (!holdsInput(output.inputs, (input) => input.endsWith("server/cache.ts"))) continue
    const file = resolve(outdir, path)
    // the brace closes the path of the template, so a page that quotes the message does not count
    if (!existsSync(file) || (await Bun.file(file).text()).includes("} called bypassCache() and cannot be prerendered"))
      return true
  }
  return false
}

/**
 * Whether the server build written to `outdir` holds `useDraftMode`: an output holds bytes of its module, and an output holds the message of a throw of its body (the module of the code or the server's texts, since the message lives there).
 * Without code splitting Bun keeps a lazy-init wrapper of every module it reached, so bytes of the module alone do not say it.
 */
async function holdsDraftMode(metafile: Bun.BuildMetafile, rootDir: string, outdir: string): Promise<boolean> {
  const draftMode = realpathSync(join(import.meta.dir, "../server/draft-mode.ts"))
  const outputs = Object.entries(metafile.outputs)
  const reached = outputs.some(([, output]) =>
    holdsInput(
      output.inputs,
      (input) =>
        input.endsWith("draft-mode.ts") &&
        [resolve(input), resolve(rootDir, input)].some((file) => existsSync(file) && realpathSync(file) === draftMode),
    ),
  )
  if (!reached) return false
  for (const [path, output] of outputs) {
    if (
      !holdsInput(
        output.inputs,
        (input) => input.endsWith("HAMUR_E2485.ts") || input.endsWith("diagnostics/texts/server.ts"),
      )
    )
      continue
    const file = resolve(outdir, path)
    if (!existsSync(file) || (await Bun.file(file).text()).includes(HAMUR_E2485.message)) return true
  }
  return false
}

const trimSlash = (path: string) => path.replace(/(.)\/+$/, "$1")

/** The app paths a form of a written page posts a handler to without JavaScript; none when no handler takes a form post. */
async function formTargets(hamur: HamurContext, written: WrittenPages): Promise<Set<string>> {
  const targets = new Set<string>()
  const posts = [...doorTable(hamur).files.values()].some((found) =>
    found.exports.some((entry) => entry.method === "POST" && !entry.raw),
  )
  if (!posts) return targets
  const { app, outputDir } = hamur.options
  const base = app.baseURL.replace(/\/+$/, "")
  const marker = Buffer.from(`${FORM_KEY}=`)
  for (const page of written.pages) {
    if (page.status < 200 || page.status >= 300 || !page.file.endsWith(".html")) continue
    const bytes = Buffer.from(await Bun.file(join(outputDir, "public", page.file)).arrayBuffer())
    if (!bytes.includes(marker)) continue
    const from = `${ORIGIN}${base}${page.path}`
    for (const action of formActions(bytes.toString("utf8"))) {
      if (!URL.parse(action, from)?.searchParams.has(FORM_KEY)) continue
      const path = linkPath(action, from, app.baseURL, app.buildAssetsDir)
      if (path !== undefined) targets.add(trimSlash(path))
    }
  }
  return targets
}

function ruleReason(rule: RouteRule): string | undefined {
  if (cachesAnswers(rule)) return `route rule ${isrSeconds(rule) !== undefined ? "isr" : rule.cache ? "cache" : "swr"}`
  if (rule.ssr === false) return "route rule ssr: false"
  if (rule.prerender === false) return "route rule prerender: false"
  if (rule.prerender === "shell") return 'route rule prerender: "shell"'
  return undefined
}

/**
 * The page route records `hamur build` leaves out of the deployed server bundle, decided after the prerender from the route
 * table, the rule table, the config, what the prerender wrote and the call the first server build holds that renders them at request time.
 */
export async function fileOnlyRecords(
  hamur: HamurContext,
  written: WrittenPages,
  onDemand: OnDemandCall | null,
): Promise<FileOnlyPages> {
  const { options } = hamur
  const records = new Set<RouteRecord>()
  const kept: FileOnlyPages["kept"] = []
  if (getPreset(options.preset).prerender) return { records, kept }
  const appWide = !servesPageFiles(hamur)
    ? `preset ${options.preset} cannot answer a page's file`
    : servesTenants(hamur)
      ? "site.tenants"
      : options.experimental.runtimeBaseURL
        ? "experimental.runtimeBaseURL"
        : (onDemand ?? undefined)

  const files = new Map<string, string>()
  for (const page of written.pages)
    if (page.status >= 200 && page.status < 300) files.set(trimSlash(page.path), page.file)
  const payloads = new Set(written.payloads.map(trimSlash))
  const posted = appWide ? new Set<string>() : await formTargets(hamur, written)
  const rules = createRouteRules(hamur.routeRules, hamur.options.app.caseSensitive)
  const scoped = Object.entries(hamur.routeRules ?? {}).flatMap(([key, value]) => {
    const { method, pattern } = splitRuleKey(key)
    const entries: RuleEntry[] = Array.isArray(value) ? value : [value]
    const what = method !== undefined ? "a method" : entries.some((entry) => entry.when) ? "a when entry" : undefined
    return what ? [{ key, what, rules: createRouteRules({ [pattern]: {} }, hamur.options.app.caseSensitive) }] : []
  })
  const router = (pattern: string) => {
    const found = createRouter<true>({ caseSensitive: options.app.caseSensitive, escapes: true })
    for (const path of expandOptional(pattern)) found.insert(path, true)
    return found
  }

  const pathReason = async (path: string): Promise<string | undefined> => {
    const file = files.get(trimSlash(path))
    if (file === undefined) return `${path} was not written`
    if (!staticCandidates(path).includes(file))
      return `${path} was written as ${file}, which a request for it does not find`
    const ruled = ruleReason(rules.match(path).rule)
    if (ruled) return ruled
    const rule = scoped.find((entry) => entry.rules.match(path).matches.length)
    if (rule) return `route rule ${rule.key} has ${rule.what}`
    if (posted.has(trimSlash(path))) return `a form posts a handler to ${path}`
    if (
      !payloads.has(trimSlash(path)) &&
      (await Bun.file(join(options.outputDir, "public", file)).text()).includes(payloadOpen(options.appId))
    )
      return `the payload file of ${path} was not written`
    return undefined
  }

  const pageReason = async (route: RouteRecord): Promise<string | undefined> => {
    if (isDynamicPage(route.path)) {
      if (!route.fixedParams) return "params without dynamicParams = false"
      const fixed = hamur.fixedParams?.[route.name]
      if (!fixed?.sets.length) return "no entry was written"
      for (const set of fixed.sets) {
        const params = Object.fromEntries(
          fixed.names.flatMap((name, at) => (set[at] === null ? [] : [[name, set[at]]])),
        )
        const reason = await pathReason(locationHref(hamur.routes, { name: route.name, params } as RouteLocation, "/"))
        if (reason) return reason
      }
    } else {
      const reason = await pathReason(pageUrl(route.path))
      if (reason) return reason
    }
    for (const alias of route.aliases ?? []) {
      if (isDynamicPage(alias)) return `alias ${alias} has params`
      const reason = await pathReason(pageUrl(alias))
      if (reason) return reason
    }
    return undefined
  }

  const prerendered = (route: RouteRecord): boolean => {
    if (!isDynamicPage(route.path)) return files.has(trimSlash(pageUrl(route.path)))
    const matcher = router(route.path)
    return [...files.keys()].some((path) => matcher.match(path) !== undefined)
  }

  const fuzzy = options.app.notFoundMode === "fuzzy"
  const keptBelow = "a page below it stays in the server bundle"
  const refusedBelow = "a 404 of an unlisted param below it renders it"

  /** Why a request renders the records above `route`, `undefined` when none does. */
  const visit = async (route: RouteRecord): Promise<string | undefined> => {
    const reasons: Array<string | undefined> = []
    for (const child of route.children) reasons.push(await visit(child))
    const below = reasons.includes(keptBelow) ? keptBelow : reasons.find((reason) => reason !== undefined)
    const outlet = fuzzy && !route.pathless && route.outletNotFound !== undefined && route.children.length > 0
    const covered = route.fixedParams === true && (route.notFound ?? route.error) !== undefined
    const refused = covered && route.refusalNeeds?.length !== 0
    const left = covered ? refusedBelow : undefined
    if (route.pathless || answeredByChild(route)) {
      const stays = appWide ?? below ?? (outlet || refused ? "a 404 below it renders it" : undefined)
      if (stays !== undefined) return stays
      records.add(route)
      return left
    }
    const reason =
      appWide ??
      (await pageReason(route)) ??
      (refused
        ? `a 404 of an unlisted param renders it${route.refusalNeeds?.length ? `: ${route.refusalNeeds.join("; ")}` : ""}`
        : undefined) ??
      below ??
      (outlet ? "a URL below it that matches no page renders it" : undefined)
    if (reason === undefined) {
      records.add(route)
      return left
    }
    if (prerendered(route)) kept.push({ path: route.path, reason })
    return keptBelow
  }
  for (const route of hamur.routes) await visit(route)
  kept.sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0))
  return { records, kept }
}

/** The bytes of every file below `dir`. */
export async function directoryBytes(dir: string): Promise<number> {
  const entries = await readdir(dir, { recursive: true, withFileTypes: true }).catch(() => [])
  const sizes = await Promise.all(
    entries.filter((entry) => entry.isFile()).map((entry) => stat(join(entry.parentPath, entry.name))),
  )
  return sizes.reduce((sum, info) => sum + info.size, 0)
}
