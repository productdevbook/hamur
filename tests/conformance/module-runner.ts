import { mkdir, readFile, writeFile } from "node:fs/promises"
import { dirname, join } from "node:path"
import { jsxOf } from "../../packages/hamur/src/build/source-scan.ts"
import { addModule } from "../../packages/hamur/src/cli/config-edit.ts"
import type { HamurConfig } from "../../packages/hamur/src/config/types.ts"
import { buildFixture, type Fixture } from "../utils/app.ts"
import { keepPages } from "../utils/pages.ts"
import { linkFixtureDeps } from "../utils/vite-compat.ts"

export type ConformanceLibrary = "react" | "vue" | "preact" | "svelte" | "solid" | "html"

/** A library a module's checks can run on: the modules that have an angular entry (`@hamur/image`, `@hamur/icon`, `@hamur/content`) add `conformance-angular`, and the ones with a qwik entry (`@hamur/content`) `conformance-qwik`. */
export type ModuleLibrary = ConformanceLibrary | "angular" | "qwik"

export interface ConformanceCheck {
  /** What the check proves; the failure message starts with it. */
  name: string
  /** The request path, answered by a page or route of the fixture or one the module's `files` adds. */
  path: string
  init?: RequestInit
  /** A path fetched first, without following a redirect: the cookies it sets are sent with the check's request. */
  cookiesFrom?: string
  /** Defaults to 200. */
  status?: number
  /** Strings and patterns the body must hold. */
  contains?: Array<string | RegExp>
  /** Strings and patterns the body must not hold. */
  excludes?: Array<string | RegExp>
  /** Response headers that must be present with exactly this value. */
  headers?: Record<string, string>
  /** `contains` and `excludes` are matched against the page's CSS, the stylesheets it links and its `<style>` elements, not its HTML. */
  stylesheets?: boolean
  /** The libraries the check runs on; every one by default. */
  libraries?: readonly ModuleLibrary[]
}

/** What a file `tests/conformance/modules/<name>.ts` exports. */
export interface ConformanceModuleFile {
  /** The package (`@hamur/auth`) or an absolute path, imported and listed in the fixture's `hamur.config.ts` as `hamur module add` does. */
  module: string
  checks: ConformanceCheck[]
  /** Files written into the fixture's temp copy before the build, by path below its root; pages that use the module's adapter entry for `library`. */
  files?(library: ModuleLibrary): Record<string, string | Uint8Array>
  /** Config merged over the fixture's, next to the module listed in `use`. */
  config?: HamurConfig
  /** The options the module is called with in the fixture's `hamur.config.ts`, as JSON. */
  options?: Record<string, unknown>
  /** Test values for environment variables the module reads at run time, set in the process for the build and its in-process requests unless already set (as `tests/auth.test.ts` does); never a real secret. */
  env?: Record<string, string>
  /** A fixture under `tests/fixtures` whose devDependencies the temp copy links, for a module that loads a package from the app root (`@hamur/css` and `sass`). */
  fixtureDeps?: string
}

export const PAGE_EXTENSIONS: Record<ModuleLibrary, string> = {
  react: "tsx",
  preact: "tsx",
  solid: "tsx",
  vue: "vue",
  svelte: "svelte",
  html: "ts",
  angular: "ts",
  qwik: "tsx",
}

export const pagePath = (library: ModuleLibrary, name: string): string =>
  `app/pages/${name}.${PAGE_EXTENSIONS[library]}`

export interface Answer {
  status: number
  headers: Headers
  body: string
}

export interface Mismatch {
  expected: string
  found: string
}

const show = (pattern: string | RegExp): string =>
  typeof pattern === "string" ? JSON.stringify(pattern) : String(pattern)
const holds = (body: string, pattern: string | RegExp): boolean =>
  typeof pattern === "string" ? body.includes(pattern) : pattern.test(body)
const excerpt = (whole: string): string => {
  const start = whole.search(/<body[\s>]/i)
  const body = start === -1 ? whole : whole.slice(start)
  return body.length > 300 ? `${JSON.stringify(body.slice(0, 300))}…` : JSON.stringify(body)
}

export function mismatches(check: ConformanceCheck, answer: Answer): Mismatch[] {
  const found: Mismatch[] = []
  const status = check.status ?? 200
  if (answer.status !== status)
    found.push({ expected: `status ${status}`, found: `status ${answer.status}, body ${excerpt(answer.body)}` })
  for (const pattern of check.contains ?? []) {
    if (!holds(answer.body, pattern))
      found.push({ expected: `the body to contain ${show(pattern)}`, found: `body ${excerpt(answer.body)}` })
  }
  for (const pattern of check.excludes ?? []) {
    if (holds(answer.body, pattern))
      found.push({ expected: `the body not to contain ${show(pattern)}`, found: `body ${excerpt(answer.body)}` })
  }
  for (const [name, value] of Object.entries(check.headers ?? {})) {
    const actual = answer.headers.get(name)
    if (actual !== value)
      found.push({
        expected: `header ${name}: ${value}`,
        found: actual === null ? `no ${name} header` : `${name}: ${actual}`,
      })
  }
  return found
}

export function failureMessage(module: string, library: string, check: ConformanceCheck, problems: Mismatch[]): string {
  const lines = problems.map(({ expected, found }) => `  expected ${expected}\n  found    ${found}`)
  return `module ${module} · conformance-${library} · ${check.path} · ${check.name}\n${lines.join("\n")}`
}

/** Throws one message naming the module, the library and the path when the answer misses what the check expects. */
export function assertAnswer(module: string, library: string, check: ConformanceCheck, answer: Answer): void {
  const problems = mismatches(check, answer)
  if (problems.length) throw new Error(failureMessage(module, library, check, problems))
}

export function validateModuleFile(file: string, value: Record<string, unknown>): ConformanceModuleFile {
  if (typeof value.module !== "string" || value.module === "")
    throw new Error(
      `${file}: export \`module\` must be the module's package or absolute path as a string (got ${typeof value.module})`,
    )
  if (!Array.isArray(value.checks) || value.checks.length === 0)
    throw new Error(`${file}: export \`checks\` must be a non-empty array of ConformanceCheck`)
  for (const [index, check] of (value.checks as Array<Partial<ConformanceCheck>>).entries()) {
    if (typeof check?.name !== "string" || typeof check.path !== "string" || !check.path.startsWith("/")) {
      throw new Error(`${file}: checks[${index}] needs a \`name\` and a \`path\` that starts with "/"`)
    }
  }
  if (
    value.env !== undefined &&
    (typeof value.env !== "object" ||
      value.env === null ||
      Object.values(value.env).some((entry) => typeof entry !== "string"))
  )
    throw new Error(`${file}: export \`env\` must be an object of strings`)
  if (value.files !== undefined && typeof value.files !== "function")
    throw new Error(`${file}: export \`files\` must be a function of the library`)
  if (value.options !== undefined && (typeof value.options !== "object" || value.options === null))
    throw new Error(`${file}: export \`options\` must be an object`)
  if (value.fixtureDeps !== undefined && typeof value.fixtureDeps !== "string")
    throw new Error(`${file}: export \`fixtureDeps\` must be the name of a fixture under tests/fixtures`)
  return value as unknown as ConformanceModuleFile
}

function withOptions(source: string, def: ConformanceModuleFile): string {
  if (def.options === undefined) return source
  const name = new RegExp(
    `^import (\\w+) from ["']${def.module.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&")}["']`,
    "m",
  ).exec(source)?.[1]
  return name === undefined ? source : source.replace(`${name}()`, `${name}(${JSON.stringify(def.options)})`)
}

const builds = new Map<string, Promise<Fixture>>()

/**
 * Builds `conformance-<library>` with the module added, once per module and library: every check of the module shares it, and the base
 * K-rows keep their own builds. `edit` changes the files the module writes (the runner's own test breaks an adapter entry with it) and skips the cache.
 */
export function moduleFixture(
  def: ConformanceModuleFile,
  library: ModuleLibrary,
  edit?: (files: Record<string, string | Uint8Array>) => Record<string, string | Uint8Array>,
): Promise<Fixture> {
  const key = `${def.module}\0${library}`
  const cached = edit === undefined ? builds.get(key) : undefined
  if (cached) return cached
  for (const [name, value] of Object.entries(def.env ?? {})) process.env[name] ??= value
  const files = def.files?.(library) ?? {}
  const written = edit ? edit({ ...files }) : files
  const built = buildFixture(`conformance-${library}`, {
    config: def.config,
    prepare: async (root) => {
      await keepPages(
        root,
        def.checks.map(({ path }) => path.split(/[/?]/)[1]!),
      )
      const config = join(root, "hamur.config.ts")
      await writeFile(config, withOptions(addModule(await readFile(config, "utf8"), def.module, jsxOf(config)), def))
      if (def.fixtureDeps) await linkFixtureDeps(root, def.fixtureDeps)
      for (const [path, content] of Object.entries(written)) {
        await mkdir(dirname(join(root, path)), { recursive: true })
        await writeFile(join(root, path), content)
      }
    },
  })
  if (edit === undefined) builds.set(key, built)
  return built
}

export async function closeModuleFixture(def: ConformanceModuleFile, library: ModuleLibrary): Promise<void> {
  const key = `${def.module}\0${library}`
  const built = builds.get(key)
  builds.delete(key)
  await (await built)?.close()
}

/** The text of every stylesheet `html` links and every `<style>` it holds, in document order. */
export async function pageStylesheets(app: Pick<Fixture, "fetch">, html: string): Promise<string> {
  const parts = await Promise.all(
    [...html.matchAll(/<link\b[^>]*>|<style\b[^>]*>([\s\S]*?)<\/style>/gi)].map(async (match) => {
      if (match[1] !== undefined) return match[1]
      if (!/\brel=["']?stylesheet/i.test(match[0])) return ""
      const href = /\bhref=["']([^"']+)["']/i.exec(match[0])?.[1]
      if (href === undefined) return ""
      const url = new URL(href.replaceAll("&amp;", "&"), "http://localhost/")
      return (await app.fetch(`${url.pathname}${url.search}`)).text()
    }),
  )
  return parts.join("\n")
}

async function withCookies(app: Pick<Fixture, "fetch">, path: string, init: RequestInit): Promise<RequestInit> {
  const entered = await app.fetch(path, { redirect: "manual" })
  const cookie = entered.headers
    .getSetCookie()
    .map((line) => line.split(";")[0])
    .join("; ")
  const headers = new Headers(init.headers)
  headers.set("cookie", cookie)
  return { ...init, headers }
}

export async function runCheck(
  def: ConformanceModuleFile,
  library: ModuleLibrary,
  check: ConformanceCheck,
  app: Pick<Fixture, "fetch">,
): Promise<void> {
  const init = check.init ?? { headers: { accept: "text/html" } }
  const response = await app.fetch(
    check.path,
    check.cookiesFrom ? await withCookies(app, check.cookiesFrom, init) : init,
  )
  const body = await response.text()
  assertAnswer(def.module, library, check, {
    status: response.status,
    headers: response.headers,
    body: check.stylesheets ? await pageStylesheets(app, body) : body,
  })
}
