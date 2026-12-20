import { diagnostic, DiagnosticError } from "../shared/diagnostics/index.ts"
import { existsSync, readFileSync, statSync } from "node:fs"
import { dirname, isAbsolute, join, relative, resolve } from "node:path"
import { isPlainObject } from "../shared/merge.ts"
import { slashPath } from "../shared/slash-path.ts"
import { importHook, withImportHooks } from "./import-hooks.ts"

/** The conditions a target object is read with: Bun runs the build, and every Hamur bundle is ESM. */
const CONDITIONS: ReadonlySet<string> = new Set(["bun", "node", "import", "default"])

const TARGET_CONDITIONS: Record<string, readonly string[]> = {
  browser: ["browser", "module"],
  bun: ["bun", "node", "module-sync"],
  node: ["node", "module-sync"],
}

/** The conditions Bun reads an `imports` entry with in a build; `dev` is one whose `NODE_ENV` is `development`. */
export function buildConditions(
  { target = "browser", conditions = [] }: Pick<Bun.BuildConfig, "target" | "conditions">,
  dev: boolean,
): ReadonlySet<string> {
  return new Set([
    ...["import", "default", "node-addons"],
    ...(TARGET_CONDITIONS[target] ?? []),
    ...[conditions].flat(),
    ...(dev ? ["development"] : []),
  ])
}

export interface Scope {
  dir: string
  imports: Record<string, unknown>
}

/** The scope of each folder read so far, which one build keeps: it stats each folder's `package.json` once, not once per import. */
export type ScopeCache = Map<string, Scope | undefined>

const scopes = new Map<string, { mtime: number; scope: Scope | undefined }>()

/** The nearest `package.json` above `from` (a file or a folder) and its `imports`, as Node reads a package scope. */
function scopeOf(from: string, cache?: ScopeCache): Scope | undefined {
  const walked: string[] = []
  const found = (scope: Scope | undefined) => {
    if (cache) for (const dir of walked) cache.set(dir, scope)
    return scope
  }
  for (let dir = from; ; dir = dirname(dir)) {
    if (cache?.has(dir)) return found(cache.get(dir))
    walked.push(dir)
    const file = join(dir, "package.json")
    let mtime: number | undefined
    try {
      mtime = statSync(file).mtimeMs
    } catch {}
    if (mtime !== undefined) {
      const kept = scopes.get(file)
      if (kept?.mtime === mtime) return found(kept.scope)
      let imports: unknown
      try {
        imports = (JSON.parse(readFileSync(file, "utf8")) as { imports?: unknown }).imports
      } catch {}
      const scope = isPlainObject(imports) ? { dir, imports } : undefined
      scopes.set(file, { mtime, scope })
      return found(scope)
    }
    if (dirname(dir) === dir) return found(undefined)
  }
}

function targetOf(value: unknown, conditions: ReadonlySet<string>): string | undefined {
  if (typeof value === "string") return value
  if (Array.isArray(value)) {
    for (const item of value) {
      const found = targetOf(item, conditions)
      if (found !== undefined) return found
    }
    return undefined
  }
  if (!isPlainObject(value)) return undefined
  for (const [condition, item] of Object.entries(value)) {
    if (!conditions.has(condition)) continue
    const found = targetOf(item, conditions)
    if (found !== undefined) return found
  }
  return undefined
}

export interface ImportMatch {
  /** The file the specifier names, or the package specifier of a target that is not `./`. */
  path: string
  /** The part of the specifier the entry names (`#app/`), and the folder it stands for (`<root>/app/`). */
  prefix: string
  base: string
}

interface StarKey {
  key: string
  prefix: string
  suffix: string
}

const starKeys = new WeakMap<Scope, StarKey[]>()

/** The keys of `scope` with one `*`, in the order the file lists them. */
function starsOf(scope: Scope): StarKey[] {
  let stars = starKeys.get(scope)
  if (!stars) {
    stars = []
    for (const key of Object.keys(scope.imports)) {
      const star = key.indexOf("*")
      if (star === -1 || key.indexOf("*", star + 1) !== -1) continue
      stars.push({ key, prefix: key.slice(0, star), suffix: key.slice(star + 1) })
    }
    starKeys.set(scope, stars)
  }
  return stars
}

const matchesOfBuild = new WeakMap<ScopeCache, WeakMap<Scope, Map<string, ImportMatch | undefined>>>()

function matchOf(
  specifier: string,
  scope: Scope,
  conditions: ReadonlySet<string> = CONDITIONS,
): ImportMatch | undefined {
  const place = (target: string) => (target.startsWith("./") ? resolve(scope.dir, target) : target)
  const exact = scope.imports[specifier]
  if (exact !== undefined && !specifier.includes("*")) {
    const target = targetOf(exact, conditions)
    return target === undefined ? undefined : { path: place(target), prefix: specifier, base: place(target) }
  }
  let best: StarKey | undefined
  for (const star of starsOf(scope)) {
    const { key, prefix, suffix } = star
    if (!specifier.startsWith(prefix) || specifier.length < key.length || !specifier.endsWith(suffix)) continue
    if (
      !best ||
      prefix.length > best.prefix.length ||
      (prefix.length === best.prefix.length && key.length > best.key.length)
    )
      best = star
  }
  if (!best) return undefined
  const target = targetOf(scope.imports[best.key], conditions)
  if (target === undefined) return undefined
  const middle = specifier.slice(best.prefix.length, specifier.length - best.suffix.length)
  const head = target.slice(0, target.indexOf("*") === -1 ? target.length : target.indexOf("*"))
  return {
    path: place(target.replaceAll("*", middle)),
    prefix: best.prefix,
    base: head.startsWith("./") ? `${resolve(scope.dir, head)}${head.endsWith("/") ? "/" : ""}` : head,
  }
}

/** `specifier` through the `imports` of the nearest `package.json` above `from`, exact key first, then the `*` key with the longest prefix; a build's `cache` also keeps each answer. */
export function importsMatch(specifier: string, from: string, cache?: ScopeCache): ImportMatch | undefined {
  if (!specifier.startsWith("#") || !from) return undefined
  const scope = scopeOf(from, cache)
  if (!scope) return undefined
  if (!cache) return matchOf(specifier, scope)
  let byScope = matchesOfBuild.get(cache)
  if (!byScope) matchesOfBuild.set(cache, (byScope = new WeakMap()))
  let answers = byScope.get(scope)
  if (!answers) byScope.set(scope, (answers = new Map()))
  if (answers.has(specifier)) return answers.get(specifier)
  const found = matchOf(specifier, scope)
  answers.set(specifier, found)
  return found
}

/** `mapImport` as a build with `conditions` reads the entry. */
export const mapImportFor = (specifier: string, from: string, conditions?: ReadonlySet<string>): string => {
  const scope = specifier.startsWith("#") && from ? scopeOf(from) : undefined
  return (scope && matchOf(specifier, scope, conditions)?.path) ?? specifier
}

/** The file or package `specifier` names through `package.json` `imports`, or `specifier` itself when no entry names it. */
export const mapImport = (specifier: string, from: string, cache?: ScopeCache): string =>
  importsMatch(specifier, from, cache)?.path ?? specifier

const REMOVED_ALIAS = /^([~@])\/(.*)$/

/** What replaces a `~/x` or `@/x`, which named `srcDir` until the aliases were removed; `undefined` for any other specifier. */
export function removedAlias(specifier: string): string | undefined {
  const match = REMOVED_ALIAS.exec(specifier)
  return match
    ? `the ${match[1]} alias was removed: write "#app/${match[2]}" with "#app/*" in package.json imports, or a relative path`
    : undefined
}

function lineOf(file: string, specifier: string): number | undefined {
  let text: string
  try {
    text = readFileSync(file, "utf8")
  } catch {
    return undefined
  }
  const at = ['"', "'", "`", "("].map((quote) => text.indexOf(`${quote}${specifier}`)).filter((index) => index !== -1)
  if (!at.length) return undefined
  return text.slice(0, Math.min(...at)).split("\n").length
}

/** The build error of a `~/` or `@/` specifier, with the importing file and line. */
export function removedAliasError(specifier: string, importer: string | undefined, rootDir: string): Error {
  const shown = importer
    ? rootDir && isAbsolute(importer)
      ? relative(rootDir, importer).replaceAll("\\", "/")
      : importer
    : undefined
  const line = importer ? lineOf(importer, specifier) : undefined
  const at = shown ? `${shown}${line === undefined ? "" : `:${line}`} imports` : "Import of"
  return new Error(`${at} ${JSON.stringify(specifier)}; ${removedAlias(specifier)}`)
}

/** A `~/` or `@/` specifier fails with its file and line; the app's builds read a stylesheet's `@import`s in the chain step `hamur:css-imports`. */
export function removedAliasPlugin(rootDir: string): Bun.BunPlugin {
  return withImportHooks({ name: "hamur-imports", setup() {} }, [
    importHook({
      name: "hamur:removed-alias",
      filter: { id: REMOVED_ALIAS },
      resolve: ({ path, importer }) => {
        throw removedAliasError(path, importer, rootDir)
      },
    }),
  ])
}

/**
 * A `~/` or `@/` specifier fails with its file and line; a CSS `@import "#…"` resolves through the importer's
 * `package.json` `imports` (a script's `#…` is Bun's own); the webpack form `@import "~pkg/x.css"` fails; a bare `.css` `@import`
 * resolves from the importing file. The package step is limited to `.css` specifiers: a filter that matches bare script specifiers
 * (`react-refresh/runtime/index.js`) changes how Bun resolves them even when the callback returns nothing.
 */
export function importsPlugin(rootDir: string): Bun.BunPlugin {
  return {
    name: "hamur-imports",
    setup(build) {
      build.onResolve({ filter: REMOVED_ALIAS }, ({ path, importer }) => {
        throw removedAliasError(path, importer, rootDir)
      })
      build.onResolve({ filter: /^~[^/]/ }, ({ path, importer, kind }) => {
        if (kind !== "import-rule") return undefined
        const from = rootDir && isAbsolute(importer) ? slashPath(relative(rootDir, importer)) : importer
        throw new DiagnosticError("HAMUR_E1388", diagnostic("HAMUR_E1388", { specifier: path }), { at: from })
      })
      build.onResolve({ filter: /^#/ }, ({ path, importer, resolveDir, kind }) => {
        if (kind !== "import-rule" || !importer) return undefined
        const dir = resolveDir || dirname(importer)
        const target = mapImport(path, dir)
        if (target === path) return undefined
        try {
          return { path: Bun.resolveSync(target, dir) }
        } catch {
          return existsSync(target) ? { path: target } : undefined
        }
      })
      build.onResolve(
        { filter: /^(?![./~#]|[a-zA-Z][a-zA-Z0-9+.-]*:).*\.css$/ },
        ({ path, importer, resolveDir, kind }) => {
          if (kind !== "import-rule" || !importer) return undefined
          const dir = resolveDir || dirname(importer)
          if (existsSync(join(dir, path))) return undefined
          try {
            return { path: Bun.resolveSync(path, dir) }
          } catch {
            return undefined
          }
        },
      )
    },
  }
}
