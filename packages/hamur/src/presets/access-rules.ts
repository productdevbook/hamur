import { readdir } from "node:fs/promises"
import { join } from "node:path"
import type { HamurContext } from "../build/context.ts"
import { scanPublicFiles } from "../build/client-paths.ts"
import { buildLogger } from "../log/index.ts"
import { accessRuleOf, createRouteRules, everyRouteRule, type RouteRule } from "../shared/route-rules.ts"
import { RATE_LIMIT_NEEDS } from "../server/rate-limit.ts"
import { runtimeName } from "./index.ts"
import { isEnvRef } from "../shared/env-ref.ts"
import { diagnostic } from "../shared/diagnostic-link.ts"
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
        diagnostic(
          "HAMUR_W2044",
          `Route rule ${JSON.stringify(pattern)} basicAuth.password is a literal in the config file, which ends up in the repository; use env("NAME")`,
        ),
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

/**
 * After the prerender: the platform answers a prerendered page and a file of the output's `public/` (the app's own files and
 * the build's `/_hamur/` assets) before the function. A prerendered page under an `ipRestriction` or `basicAuth` rule, found as the
 * server finds it, is a build error, and so is a file that a rule's pattern names. Any other file warns once per rule. Cloudflare
 * does not call it: `run_worker_first` sends those paths to the worker.
 */
export async function checkPlatformServed(hamur: HamurContext, platform: string): Promise<void> {
  const ruleOf = accessRuleOf(hamur.routeRules)
  if (ruleOf.empty) return
  const rules = createRouteRules(hamur.routeRules)
  const names = (pattern: string, file: string) => {
    const at = (path: string) => rules.match(path).matches.some((entry) => entry.pattern === pattern)
    return at(file) && !at(file.replace(/\.[^./]*$/, ""))
  }
  const prerendered = [...(await prerenderedPaths(hamur))].toSorted()
  const problems = prerendered.flatMap((path) => {
    const found = ruleOf(path)
    const file = `${path.replace(/\/+$/, "")}/index.html`
    return found === undefined
      ? []
      : [
          `Route rule ${JSON.stringify(found.pattern)} ${found.key} does not protect ${file}, which the ${platform} platform serves itself; drop prerender for these paths`,
        ]
  })
  const warned = new Map<string, string>()
  for (const file of await scanPublicFiles(join(hamur.options.outputDir, "public"))) {
    const path = file.split("/").map(encodeURIComponent).join("/")
    const found = ruleOf(path)
    if (found === undefined) continue
    if (names(found.pattern, path))
      problems.push(
        `Route rule ${JSON.stringify(found.pattern)} ${found.key} does not protect ${path}, which the ${platform} platform serves itself; serve the file from a server route instead`,
      )
    else warned.set(`${found.pattern} ${found.key}`, `Route rule ${JSON.stringify(found.pattern)} ${found.key}`)
  }
  if (problems.length) throw new Error(problems.join("\n"))
  for (const rule of warned.values())
    buildLogger("hamur").warn(
      diagnostic("HAMUR_W2045", `${rule} does not protect files the ${platform} platform serves itself`),
    )
}

const rateLimitPatterns = (hamur: HamurContext): string[] =>
  everyRouteRule(hamur.routeRules).flatMap(([pattern, rule]) => (rule.rateLimit ? [pattern] : []))

/** A static build has no server, so a `rateLimit` rule does nothing there. */
export function rateLimitIgnored(hamur: HamurContext, preset: string): void {
  if (runtimeName(preset) !== "static") return
  for (const pattern of rateLimitPatterns(hamur))
    buildLogger("hamur").warn(
      diagnostic("HAMUR_W2046", `Route rule ${JSON.stringify(pattern)} rateLimit is ignored on the static preset`),
    )
}

/** Only vercel and netlify run a `function` rule; one warning per rule elsewhere. */
export function functionRuleIgnored(hamur: HamurContext, preset: string): void {
  if (preset === "vercel" || preset === "netlify") return
  const keys = new Set(everyRouteRule(hamur.routeRules).flatMap(([pattern, rule]) => (rule.function ? [pattern] : [])))
  for (const pattern of keys)
    buildLogger("hamur").warn(
      diagnostic("HAMUR_W2047", `Route rule ${JSON.stringify(pattern)} function is ignored on the ${preset} preset`),
    )
}

async function bundleHasStep(dir: string): Promise<boolean> {
  const files = await readdir(dir, { recursive: true }).catch(() => [] as string[])
  for (const file of files)
    if (file.endsWith(".mjs") && (await Bun.file(join(dir, file)).text()).includes(RATE_LIMIT_NEEDS)) return true
  return false
}

/** On a preset without one long-lived process, a `ratelimit` mount in memory counts per isolate or instance; warns once when a rule or the step uses it. */
export async function rateLimitInMemory(hamur: HamurContext, platform: string): Promise<void> {
  const mount = hamur.options.storage.ratelimit
  if (mount && builtInName(mount) !== "memory") return
  if (!rateLimitPatterns(hamur).length && !(await bundleHasStep(join(hamur.options.outputDir, "server")))) return
  const alone = platform.startsWith("cloudflare") ? "each isolate counts alone" : "each instance counts alone"
  buildLogger("hamur").warn(
    diagnostic(
      "HAMUR_W2048",
      `rateLimit counts in memory on the ${platform} preset: ${alone}; mount storage.ratelimit on a shared driver`,
    ),
  )
}

/** What the platform ends or refuses before the function's own `bodyLimit` or `timeout` is reached. */
export function warnPlatformLimits(hamur: HamurContext, platform: "vercel" | "netlify"): void {
  const configured = hamur.options.vercel.functions.maxDuration
  const duration = platform === "netlify" ? 60 : typeof configured === "number" ? configured : 300
  for (const [pattern, rule] of everyRouteRule(hamur.routeRules)) {
    if (platform === "vercel" && typeof rule.bodyLimit === "number" && rule.bodyLimit > 4_500_000) {
      buildLogger("hamur").warn(
        diagnostic(
          "HAMUR_W2049",
          `bodyLimit on ${JSON.stringify(pattern)} is above Vercel's 4.5 MB request body limit`,
        ),
      )
    }
    if (typeof rule.timeout === "number" && rule.timeout >= duration) {
      buildLogger("hamur").warn(
        diagnostic(
          "HAMUR_W2050",
          `Route rule ${JSON.stringify(pattern)} timeout ${rule.timeout} is at or above the ${platform} function's ${duration} s duration; the platform ends the function first`,
        ),
      )
    }
  }
}
