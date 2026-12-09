import { existsSync, readFileSync, statSync } from "node:fs"
import { importHook, withImportHooks } from "./import-hooks.ts"
import { join } from "node:path"
import { pathToFileURL } from "node:url"
import { findPreset, runtimeName } from "../presets/index.ts"
import type { EnvEntry } from "../config/env.ts"
import { ConfigError, shownPath } from "../config/errors.ts"
import type { ResolvedConfig } from "../config/types.ts"
import { envRefsOf } from "../shared/env-ref.ts"
import { EnvError, readEnv } from "../runtime/env.ts"
import type { HamurContext } from "./context.ts"
import { sourceDirs } from "./layers.ts"
import { realPath } from "./paths.ts"
import { closing, findCalls, jsxOf, mask, members } from "./source-scan.ts"
import { typeImportPath } from "./typegen.ts"
import { virtualId } from "./vfs.ts"

const RUNTIME_ENV = join(import.meta.dir, "../runtime/env.ts")
const DEFINE_ENV = join(import.meta.dir, "../config/env.ts")
const SHARED_PRERENDER = join(import.meta.dir, "../shared/prerender.ts")
const NAME = /^[A-Za-z_][A-Za-z0-9_]*$/
const BUILT_IN_KEYS = new Set(["MODE", "DEV", "PROD", "SSR", "BASE_URL"])
const KEY = /^(?:([\w$]+)|(["'])([^"'\n]*)\2)\s*:/
const NO_EXPORT = /^No matching export in "(.+)" for import\x20"(.+)"$/
const q = JSON.stringify

export const ENV_PUBLIC = "#hamur/env/public"
export const ENV_PRIVATE = "#hamur/env/private"
/** Server only: the run-time env, `env`, that `runtimeConfig` and `#hamur/env/private` read, and `atLoad` when it is the platform's. */
export const ENV_SOURCE = "#hamur/env/source"
const RUNTIME_CONFIG = join(import.meta.dir, "../runtime/config.ts")

/** What the build reads from the text of `app/env.ts` without running it. */
export interface EnvDeclaration {
  name: string
  public: boolean
  static: boolean
  description?: string
  /** The `default` when it is a string literal. */
  default?: string
  /** The source text of `schema`, whitespace collapsed; absent for an entry without one. */
  schema?: string
  /** The `app/env.ts` whose entry wins: the app's, else the highest layer's. */
  file: string
}

export interface EnvState {
  declarations: EnvDeclaration[]
  /** The validated value of each `static` entry, read when the build starts. */
  staticValues: Record<string, unknown>
}

/** Each `app/env.ts` of the app and its layers that exists, highest priority first. */
export function envFiles(options: ResolvedConfig): string[] {
  return sourceDirs(options)
    .map(({ srcDir }) => join(srcDir, "env.ts"))
    .filter((file) => existsSync(file))
}

/** The key of an object member and the offset after its `:`; a quoted key is read from the source, which the mask blanks. */
function memberKey(
  source: string,
  masked: string,
  part: { start: number; end: number },
): { name: string; value: number } | undefined {
  const start = part.start + masked.slice(part.start, part.end).search(/\S/)
  const key = KEY.exec(source.slice(start, part.end))
  return key ? { name: key[1] ?? key[3]!, value: start + key[0].length } : undefined
}

function stringLiteral(text: string): string | undefined {
  const found = /^(["'])((?:\\.|(?!\1)[^\\\n])*)\1$/.exec(text)
  if (!found) return undefined
  const body = found[1] === "'" ? found[2]!.replace(/\\'/g, "'").replace(/"/g, '\\"') : found[2]!
  try {
    return JSON.parse(`"${body}"`) as string
  } catch {
    return undefined
  }
}

function flag(code: string, key: string, name: string, shown: string): boolean {
  if (code !== "true" && code !== "false")
    throw new ConfigError("HAMUR_E1135", `${key} of ${name} must be true or false`, { at: shown })
  return code === "true"
}

/** The names, `public`, `static` and a literal `description` of `export default defineEnv({ … })`. */
export function readEnvDeclarations(source: string, file: string, shown: string): EnvDeclaration[] {
  const masked = mask(source, { jsx: jsxOf(file) })
  const literal = new ConfigError(
    "HAMUR_E1136",
    `${shown} must default-export defineEnv({ ... }) with an object literal`,
  )
  const head = /(?<![\w$.])export\s+default\s+/.exec(masked)
  const call = head && findCalls(masked, ["defineEnv"]).find((found) => found.start === head.index + head[0].length)
  if (!call) throw literal
  const inside = masked.slice(call.open + 1, call.close)
  const at = inside.search(/\S/)
  const open = call.open + 1 + at
  const close = at === -1 || inside[at] !== "{" ? -1 : closing(masked, open)
  if (close === -1 || !/^\s*,?\s*$/.test(masked.slice(close + 1, call.close))) throw literal
  const declarations: EnvDeclaration[] = []
  for (const part of members(masked, open, close)) {
    const key = memberKey(source, masked, part)
    if (!key) {
      const bare = /^\s*([\w$]+)\s*$/.exec(masked.slice(part.start, part.end))
      if (bare) throw new ConfigError("HAMUR_E1137", `${bare[1]} must be an object literal`, { at: shown })
      throw literal
    }
    const { name } = key
    if (!NAME.test(name)) throw new ConfigError("HAMUR_E1138", `${name} is not a valid variable name`, { at: shown })
    if (name.startsWith("HAMUR_"))
      throw new ConfigError("HAMUR_E1139", `${name} is reserved for Hamur's own settings`, {
        at: shown,
      })
    if (name === "NODE_ENV")
      throw new ConfigError("HAMUR_E1140", `NODE_ENV is set by hamur dev and hamur build`, { at: shown })
    // JavaScript keeps the last of two equal keys and the build would read the first, so `public` could differ.
    if (declarations.some((declared) => declared.name === name))
      throw new ConfigError("HAMUR_E1141", `${name} is declared twice`, { at: shown })
    const value = masked.slice(key.value, part.end)
    const brace = value.search(/\S/)
    const entryOpen = key.value + brace
    const entryClose = brace === -1 || value[brace] !== "{" ? -1 : closing(masked, entryOpen)
    if (entryClose === -1 || masked.slice(entryClose + 1, part.end).trim() !== "")
      throw new ConfigError("HAMUR_E1137", `${name} must be an object literal`, { at: shown })
    const declaration: EnvDeclaration = { name, public: false, static: false, file }
    for (const field of members(masked, entryOpen, entryClose)) {
      const fieldKey = memberKey(source, masked, field)
      if (!fieldKey) continue
      const code = masked.slice(fieldKey.value, field.end).trim()
      if (fieldKey.name === "public" || fieldKey.name === "static")
        declaration[fieldKey.name] = flag(code, fieldKey.name, name, shown)
      else if (fieldKey.name === "description") {
        const start = fieldKey.value + masked.slice(fieldKey.value, field.end).search(/\S/)
        const description = stringLiteral(source.slice(start, start + code.length))
        if (description !== undefined) declaration.description = description
      } else if (fieldKey.name === "default") {
        const start = fieldKey.value + masked.slice(fieldKey.value, field.end).search(/\S/)
        const value = stringLiteral(source.slice(start, start + code.length))
        if (value !== undefined) declaration.default = value
      } else if (fieldKey.name === "schema") {
        const start = fieldKey.value + masked.slice(fieldKey.value, field.end).search(/\S/)
        declaration.schema = source.slice(start, start + code.length).replace(/\s+/g, " ")
      }
    }
    if (declaration.static && !declaration.public) {
      throw new ConfigError(
        "HAMUR_E1142",
        `${name} has static without public: a static value is written into the bundles, so only a public one may be`,
        { at: shown },
      )
    }
    if (declaration.static && BUILT_IN_KEYS.has(name))
      throw new ConfigError("HAMUR_E1143", `${name} is set by the build as import.meta.env.${name}`, { at: shown })
    declarations.push(declaration)
  }
  return declarations
}

function notJson(value: unknown): string | undefined {
  if (value === null || typeof value === "string" || typeof value === "boolean") return undefined
  if (typeof value === "number") return Number.isFinite(value) ? undefined : String(value)
  if (typeof value === "undefined") return "undefined"
  if (typeof value === "function") return "a function"
  if (typeof value !== "object") return `a ${typeof value}`
  if (Array.isArray(value)) {
    for (const item of value) {
      const found = notJson(item)
      if (found) return found
    }
    return undefined
  }
  const proto = Object.getPrototypeOf(value)
  if (proto !== Object.prototype && proto !== null)
    return `a ${(value as object).constructor?.name ?? "class instance"}`
  for (const item of Object.values(value)) {
    const found = notJson(item)
    if (found) return found
  }
  return undefined
}

async function importEnv(file: string, shown: string): Promise<Record<string, EnvEntry>> {
  try {
    // The query makes a restarted `hamur dev` read the file again instead of Bun's cached module.
    const mod = (await import(`${pathToFileURL(file).href}?t=${statSync(file).mtimeMs}`)) as {
      default?: Record<string, EnvEntry>
    }
    return mod.default ?? {}
  } catch (error) {
    throw new ConfigError(
      "HAMUR_E1144",
      `Cannot load ${shown}: ${error instanceof Error ? error.message : String(error)}`,
    )
  }
}

/**
 * Reads every `app/env.ts`, the app's entry replacing a layer's whole, and validates the `static` entries from
 * `process.env` by importing the files that declare them, as `hamur.config.ts` is imported.
 */
export async function loadEnv(
  options: ResolvedConfig,
  source: Record<string, string | undefined> = process.env,
): Promise<EnvState> {
  const declarations: EnvDeclaration[] = []
  const seen = new Set<string>()
  for (const file of envFiles(options)) {
    for (const declaration of readEnvDeclarations(readFileSync(file, "utf8"), file, shownPath(options.rootDir, file))) {
      if (seen.has(declaration.name)) continue
      seen.add(declaration.name)
      declarations.push(declaration)
    }
  }
  const references = envRefErrors(options, declarations)
  if (references.length) throw new ConfigError("HAMUR_E1244", references.join("\n"))
  const statics = declarations.filter((declaration) => declaration.static)
  if (!statics.length) return { declarations, staticValues: {} }
  const entries = await importEntries(options, statics)
  let staticValues: Record<string, unknown>
  try {
    staticValues = readEnv(entries, Object.keys(entries), source)
  } catch (error) {
    if (error instanceof EnvError) throw new ConfigError("HAMUR_E2004", error.text)
    throw error
  }
  for (const [name, value] of Object.entries(staticValues)) {
    const found = notJson(value)
    if (found) throw new ConfigError("HAMUR_E1146", `${name}: a static value must be JSON-serializable (got ${found})`)
  }
  return { declarations, staticValues }
}

/** The entries of `declarations`, imported from the `app/env.ts` that declares each. */
async function importEntries(
  options: ResolvedConfig,
  declarations: readonly EnvDeclaration[],
): Promise<Record<string, EnvEntry>> {
  const entries: Record<string, EnvEntry> = {}
  for (const file of new Set(declarations.map((declaration) => declaration.file))) {
    const imported = await importEnv(file, shownPath(options.rootDir, file))
    for (const declaration of declarations)
      if (declaration.file === file) entries[declaration.name] = imported[declaration.name] ?? {}
  }
  return entries
}

/** The config keys bundled into the client, where nothing resolves an env reference. */
const CLIENT_KEYS = ["app"]

/**
 * Every `env("NAME")` of the config names an `app/env.ts` entry; one under `runtimeConfig.public` names a public,
 * non-static one, since that part is sent to the browser.
 */
export function envRefErrors(options: object, declarations: readonly EnvDeclaration[]): string[] {
  const byName = new Map(declarations.map((declaration) => [declaration.name, declaration]))
  const errors: string[] = []
  for (const [key, value] of Object.entries(options)) {
    for (const { path, keys, name } of envRefsOf(value, [key])) {
      const reads = `${path} reads env ${q(name)}`
      const declaration = byName.get(name)
      if (CLIENT_KEYS.includes(key))
        errors.push(`${reads}, which is bundled into the client; read the value from runtimeConfig.public`)
      else if (!declaration) errors.push(`${reads}, which app/env.ts does not declare`)
      else if (keys[0] !== "runtimeConfig" || (keys.length > 1 && keys[1] !== "public")) continue
      else if (!declaration.public)
        errors.push(`${reads}, which is private; mark it public: true in app/env.ts or move the key out of public`)
      else if (declaration.static) errors.push(`${reads}, which is static; read import.meta.env.${name}`)
    }
  }
  return errors
}

/**
 * Every `app/env.ts` value read from `source`, validated, for a process outside the server bundle that resolves an
 * env reference: `hamur dev`'s public-file guard, a module's build-time connection. Throws the `EnvError` of an invalid value.
 */
export async function readEnvValues(
  hamur: Pick<HamurContext, "options" | "env">,
  source: Record<string, string | undefined> = process.env,
): Promise<Record<string, unknown>> {
  const declarations = hamur.env?.declarations ?? []
  if (!declarations.length) return {}
  return readEnv(
    await importEntries(hamur.options, declarations),
    declarations.map(({ name }) => name),
    source,
  )
}

/** Set by the prerenderer in its own process while it renders; the server bundle reads it as `import.meta.prerender`. */
export const PRERENDER_GLOBAL = "__HAMUR_PRERENDER__"

/**
 * `import.meta.env` as an object literal of exactly the build's keys and `import.meta.env.<KEY>` as each value,
 * so a key absent from it reads `undefined` on both sides; the static entries of `app/env.ts` are among them.
 */
export function envDefines(
  options: Pick<ResolvedConfig, "dev" | "mode" | "app">,
  env: EnvState | undefined,
  target: "client" | "server",
): Record<string, string> {
  const values: Record<string, unknown> = {
    ...env?.staticValues,
    MODE: options.mode,
    DEV: options.dev,
    PROD: !options.dev,
    SSR: target === "server",
    BASE_URL: options.app.baseURL,
  }
  return {
    "import.meta.env": q(values),
    ...Object.fromEntries(Object.entries(values).map(([name, value]) => [`import.meta.env.${name}`, q(value)])),
    "import.meta.prerender": target === "server" ? `globalThis.${PRERENDER_GLOBAL}` : "false",
  }
}

/** `react` as the react adapter's server render and client root read it; a build never turns Strict Mode on. */
export function reactDefines(options: Pick<ResolvedConfig, "dev" | "framework" | "react">): Record<string, string> {
  return options.framework === "react" ? { "import.meta.react": q(reactOptions(options)) } : {}
}

export function reactOptions(options: Pick<ResolvedConfig, "dev" | "react">): {
  strictMode: boolean
  identifierPrefix?: string
} {
  const { identifierPrefix } = options.react
  return {
    strictMode: options.dev && options.react.strictMode,
    ...(identifierPrefix === undefined ? {} : { identifierPrefix }),
  }
}

const publicNames = (env: EnvState | undefined) =>
  (env?.declarations ?? []).filter((declaration) => declaration.public && !declaration.static).map(({ name }) => name)

function exportLines(names: readonly string[], value: (name: string) => string): string[] {
  const lines = names.map((name, index) => `const env${index} = ${value(name)};`)
  if (names.length) lines.push(`export { ${names.map((name, index) => `env${index} as ${name}`).join(", ")} };`)
  return lines
}

/**
 * A failure at start exits 1 with the message alone on a preset that owns its process (`ownsProcess`); `hamur dev`,
 * the build's prerender and the other presets get the thrown `EnvError`.
 */
function privateModule(env: EnvState, preset: string): string {
  const read = env.declarations.filter((declaration) => !declaration.static)
  const files = [...new Set(read.map((declaration) => declaration.file))]
  const shared = publicNames(env)
  const exits = findPreset(preset)?.ownsProcess === true
  const lines = read.length
    ? [
        ...(shared.length ? [`import "#hamur/transport";`] : []),
        `import { ${shared.length ? "checkPublicEnv, readEnv" : "readEnv"} } from ${q(RUNTIME_ENV)};`,
        `import { env as source } from ${q(ENV_SOURCE)};`,
        ...(exits ? [`import { isPrerenderServer } from ${q(SHARED_PRERENDER)};`] : []),
        ...files.map((file, index) => `import schema${index} from ${q(file)};`),
        `const entries = { ${read.map(({ name, file }) => `${q(name)}: schema${files.indexOf(file)}[${q(name)}]`).join(", ")} };`,
        "let values;",
        "try {",
        `  values = readEnv(entries, ${q(read.map(({ name }) => name))}, source);`,
        ...(shared.length ? [`  checkPublicEnv(values, ${q(shared)});`] : []),
        "} catch (error) {",
        ...(exits
          ? [
              `  if (!import.meta.dev && !isPrerenderServer() && error?.name === "EnvError") {`,
              "    console.error(error.message);",
              "    globalThis.process.exit(1);",
              "  }",
            ]
          : []),
        "  throw error;",
        "}",
      ]
    : []
  const names = env.declarations.map(({ name }) => name)
  lines.push(
    ...exportLines(names, (name) =>
      Object.hasOwn(env.staticValues, name) ? q(env.staticValues[name]) : `values[${q(name)}]`,
    ),
  )
  if (names.length)
    lines.push(
      `import { setEnvValues } from ${q(RUNTIME_ENV)};`,
      `setEnvValues({ ${names.map((name, index) => `${q(name)}: env${index}`).join(", ")} });`,
    )
  if (read.length)
    lines.push(
      `import { setEnvReader } from ${q(RUNTIME_ENV)};`,
      `setEnvReader((from) => readEnv(entries, ${q(read.map(({ name }) => name))}, from));`,
    )
  return `${lines.join("\n")}\n`
}

/**
 * A cloudflare build reads `cloudflare:workers`' `env` once at load, through a specifier the bundler
 * does not resolve; where that module is missing (a test importing the worker in Bun), `process.env` and the
 * first request's env stay. Every other preset and `hamur dev` read `process.env`.
 */
export const readsPlatformEnv = (hamur: HamurContext): boolean =>
  runtimeName(hamur.options.preset) === "cloudflare" && !hamur.options.dev

function sourceModule(hamur: HamurContext): string {
  if (!readsPlatformEnv(hamur))
    return "export const env = globalThis.process?.env ?? {};\nexport const atLoad = false;\n"
  return [
    `import { stringEnv } from ${q(RUNTIME_CONFIG)};`,
    `const specifier = "cloudflare:workers";`,
    "const platform = await import(specifier).then((mod) => mod.env, () => undefined);",
    "export const atLoad = platform !== undefined;",
    "export const env = atLoad ? stringEnv(platform) : (globalThis.process?.env ?? {});",
    "",
  ].join("\n")
}

/** `#hamur/env/private` (server only) and `#hamur/env/public`, whose browser side reads the document's `__<appId>_env` tag. */
export function registerEnvModules(hamur: HamurContext): void {
  hamur.vfs.set(ENV_SOURCE, (target) => (target === "client" ? "export {};\n" : sourceModule(hamur)))
  hamur.vfs.set(ENV_PRIVATE, (target) =>
    target === "client" || !hamur.env ? "export {};\n" : privateModule(hamur.env, hamur.options.preset),
  )
  hamur.vfs.set(ENV_PUBLIC, (target) => {
    const names = publicNames(hamur.env)
    if (!names.length) return "export {};\n"
    if (target === "server") return `export { ${names.join(", ")} } from ${q(ENV_PRIVATE)};\n`
    return [
      `import "#hamur/transport";`,
      `import { documentEnv } from ${q(RUNTIME_ENV)};`,
      "const values = documentEnv();",
      ...exportLines(names, (name) => `values[${q(name)}]`),
      "",
    ].join("\n")
  })
}

/** Server entry lines: `#hamur/env/private` first, so an invalid variable stops the start before anything else runs. */
export function envEntryImports(hamur: HamurContext): string[] {
  if (!hamur.env?.declarations.length) return []
  return [
    `import ${q(ENV_PRIVATE)};`,
    ...(publicNames(hamur.env).length ? [`import * as publicEnv from ${q(ENV_PUBLIC)};`] : []),
  ]
}

export const envOption = (hamur: HamurContext): string[] =>
  publicNames(hamur.env).length ? ["env: { ...publicEnv }"] : []

/** `defineEnv` from `hamur` in a bundled `app/env.ts` is the identity function alone, not the config loader `hamur` also exports. */
export function envImportPlugin(hamur: HamurContext): Bun.BunPlugin {
  const files = new Set(envFiles(hamur.options).flatMap((file) => [file, realPath(file)]))
  return withImportHooks({ name: "hamur-env", setup() {} }, [
    importHook({
      name: "hamur:env",
      filter: { id: /^hamur$/ },
      resolve: ({ importer }) => (files.has(importer) ? { path: DEFINE_ENV } : undefined),
    }),
  ])
}

/** A build error for a `static` name imported from `#hamur/env/public`, which does not export it. */
export function staticEnvImport(hamur: HamurContext, message: string): string | undefined {
  const [, path, name] = NO_EXPORT.exec(message) ?? []
  if (path === undefined || name === undefined || !(virtualId(path) ?? path).endsWith(ENV_PUBLIC)) return undefined
  const declaration = hamur.env?.declarations.find((entry) => entry.name === name && entry.static)
  return (
    declaration &&
    `${shownPath(hamur.options.rootDir, declaration.file)}: ${name} is static; read import.meta.env.${name}`
  )
}

function jsdoc(description: string | undefined, indent: string): string[] {
  return description === undefined ? [] : [`${indent}/** ${description.replace(/\*\//g, "*\\/")} */`]
}

/** `.hamur/.env.example`, built from the text of `app/env.ts` alone; no value of the environment is read. */
export function envExample(declarations: readonly EnvDeclaration[]): string {
  const oneLine = (text: string) => text.replace(/\s+/g, " ").trim()
  return declarations
    .map((declaration) => {
      const kind = [
        declaration.schema ?? "string",
        ...(declaration.public ? ["public"] : []),
        ...(declaration.static ? ["static"] : []),
      ].join(", ")
      const fallback =
        declaration.default === undefined ? ", required" : ` (default ${oneLine(declaration.default) || '""'})`
      const description = declaration.description === undefined ? "" : `. ${oneLine(declaration.description)}`
      return `# ${kind}${fallback}${description}\n${declaration.name}=\n`
    })
    .join("")
}

/** `.hamur/types/env-vars.d.ts`, a script file so its module declarations are ambient. */
export function envVarsDts(hamur: HamurContext): string {
  const dir = join(hamur.options.buildDir, "types")
  const declarations = hamur.env?.declarations ?? []
  const type = ({ name, file }: EnvDeclaration) =>
    `import("hamur").EnvOutput<typeof import(${q(typeImportPath(dir, file))})["default"][${q(name)}]>`
  const module = (specifier: string, list: EnvDeclaration[]) => [
    `declare module ${q(specifier)} {`,
    ...list.flatMap((declaration) => [
      ...jsdoc(declaration.description, "  "),
      `  export const ${declaration.name}: ${type(declaration)};`,
    ]),
    "}",
  ]
  const statics = declarations.filter((declaration) => declaration.static)
  return [
    // A static member's type against Bun's `[key: string]: string | undefined` is TS2411 here, also with `skipLibCheck: false`.
    "// @ts-nocheck",
    ...module(ENV_PRIVATE, declarations),
    ...module(
      ENV_PUBLIC,
      declarations.filter((declaration) => declaration.public && !declaration.static),
    ),
    "interface ImportMetaEnv {",
    ...statics.flatMap((declaration) => [
      ...jsdoc(declaration.description, "  "),
      `  readonly ${declaration.name}: ${type(declaration)};`,
    ]),
    "}",
    "",
  ].join("\n")
}

/** `.hamur/types/env-names.d.ts`, the names `env()` takes and the value each resolves to, for `hamur.config.ts` too. */
export function envNamesDts(hamur: HamurContext): string {
  const dir = join(hamur.options.buildDir, "types")
  return [
    "export {};",
    `declare module "hamur" {`,
    "  interface HamurEnv {",
    ...(hamur.env?.declarations ?? []).flatMap((declaration) => [
      ...jsdoc(declaration.description, "    "),
      `    ${q(declaration.name)}: import("hamur").EnvOutput<typeof import(${q(typeImportPath(dir, declaration.file))})["default"][${q(declaration.name)}]>;`,
    ]),
    "  }",
    "}",
    "",
  ].join("\n")
}
