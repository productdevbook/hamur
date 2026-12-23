import { readFileSync, realpathSync, statSync } from "node:fs"
import { isBuiltin } from "node:module"
import { dirname, isAbsolute, join, posix, relative, resolve, sep } from "node:path"
import { buildConditions, importsMatch, mapImportFor } from "../../build/imports.ts"
import { isPlainObject } from "../../shared/merge.ts"

const TRIES = [
  "",
  ...[".ts", ".tsx", ".mts", ".js", ".jsx", ".mjs", ".vue", ".svelte"].flatMap((end) => [end, `/index${end}`]),
]
const COMPILED: Record<string, string> = { ".js": ".ts", ".jsx": ".tsx", ".mjs": ".mts" }
/** What the runtime, the build or an adapter brings, never a file of the app. */
const GIVEN =
  /^(?:(?:node|bun|https?|data):|bun$|#hamur(?:\/|$)|#server(?:\/|$)|hamur(?:\/|$)|@hamur\/)|^(?:preact|react|react-dom|solid-js|svelte|vue)(?:\/|$)|^@(?:angular|qwik\.dev|vue)\//
const LOCAL_VERSION = /^(?:workspace|file|link|portal):/
const BROWSER = buildConditions({ target: "browser" }, false)

interface Paths {
  base?: string
  /** Each pattern of `paths`, its targets absolute. */
  entries?: Array<[pattern: string, targets: string[]]>
}

export interface Resolver {
  text(path: string): string | undefined
  resolve(from: string, specifier: string): string | undefined
  /** The specifier names neither a package nor a file that was found. */
  missing(from: string, specifier: string): boolean
  places(from: string, pattern: string): string[]
  matching(place: string): string[]
}

const isFile = (path: string): boolean => {
  try {
    return statSync(path).isFile()
  } catch {
    return false
  }
}

function readObject(path: string): Record<string, unknown> | undefined {
  try {
    const found = Bun.JSONC.parse(readFileSync(path, "utf8"))
    return isPlainObject(found) ? found : undefined
  } catch {
    return undefined
  }
}

const real = (path: string): string | undefined => {
  try {
    return realpathSync(path)
  } catch {
    return undefined
  }
}

function* above(from: string): Generator<string> {
  for (let dir = from; ; dir = dirname(dir)) {
    yield dir
    if (dirname(dir) === dir) return
  }
}

/** The file an `extends` names, by path or from a package. */
function extended(from: string, specifier: string): string | undefined {
  const tries = (path: string) => [path, `${path}.json`, join(path, "tsconfig.json")].find(isFile)
  if (/^\.{0,2}\//.test(specifier)) return tries(resolve(from, specifier))
  for (const dir of above(from)) {
    const found = tries(join(dir, "node_modules", specifier))
    if (found) return found
  }
  return undefined
}

/** `baseUrl` and `paths` of a `tsconfig.json` with those of the files it extends. */
function pathsOf(path: string, root = dirname(path), seen: string[] = []): Paths {
  const config = seen.includes(path) ? undefined : readObject(path)
  if (!config) return {}
  const dir = dirname(path)
  let found: Paths = {}
  for (const parent of [config.extends].flat()) {
    const file = typeof parent === "string" ? extended(dir, parent) : undefined
    if (file) found = { ...found, ...pathsOf(file, root, [...seen, path]) }
  }
  const options = isPlainObject(config.compilerOptions) ? config.compilerOptions : {}
  const placed = (value: string, base: string) => resolve(base, value.replace("${configDir}", root))
  if (typeof options.baseUrl === "string") found = { ...found, base: placed(options.baseUrl, dir) }
  if (isPlainObject(options.paths))
    found = {
      ...found,
      entries: Object.entries(options.paths).map(([pattern, targets]) => [
        pattern,
        Array.isArray(targets)
          ? targets.flatMap((target) => (typeof target === "string" ? [placed(target, found.base ?? dir)] : []))
          : [],
      ]),
    }
  return found
}

/** Where the pattern with the longest text before its `*` leads. */
function matched({ entries = [], base }: Paths, specifier: string): string[] {
  let best: { length: number; targets: string[]; middle: string } | undefined
  for (const [pattern, targets] of entries) {
    const star = pattern.indexOf("*")
    if (star === -1) {
      if (pattern === specifier) return targets
      continue
    }
    const [before, after] = [pattern.slice(0, star), pattern.slice(star + 1)]
    if (specifier.length < before.length + after.length || !specifier.startsWith(before) || !specifier.endsWith(after))
      continue
    if (!best || star > best.length)
      best = { length: star, targets, middle: specifier.slice(star, specifier.length - after.length) }
  }
  return [
    ...(best ? best.targets.map((target) => target.replace("*", () => best.middle)) : []),
    ...(base === undefined ? [] : [join(base, specifier)]),
  ]
}

/** Resolves as the build does, on the files of the disk: paths, the `imports` of `package.json`, `tsconfig.json` and the packages of the workspace. Every path is from `dir`. */
export function resolverOf(dir: string, srcDir: string, texts: ReadonlyMap<string, string>): Resolver {
  const read = new Map<string, string | undefined>()
  const configs = new Map<string, Paths>()
  const packages = new Map<string, Record<string, unknown>>()
  const answers = new Map<string, string | false | undefined>()

  const fileAt = (base: string): string | undefined => {
    const path = relative(dir, base).split(sep).join("/")
    const compiled = COMPILED[posix.extname(path)]
    return [
      ...TRIES.map((end) => path + end),
      ...(compiled ? [path.slice(0, -posix.extname(path).length) + compiled] : []),
    ].find((each) => texts.has(each) || isFile(join(dir, each)))
  }
  const configOf = (from: string): Paths => {
    const known = configs.get(from)
    if (known) return known
    let found: Paths = {}
    for (const each of above(from)) {
      const file = ["tsconfig.json", "jsconfig.json"].map((name) => join(each, name)).find(isFile)
      if (!file) continue
      found = pathsOf(file)
      break
    }
    configs.set(from, found)
    return found
  }
  const versionOf = (from: string, name: string): string | undefined => {
    for (const each of above(from)) {
      let own = packages.get(each)
      if (!own) packages.set(each, (own = readObject(join(each, "package.json")) ?? {}))
      for (const key of ["dependencies", "devDependencies", "peerDependencies", "optionalDependencies"]) {
        const list = own[key]
        if (isPlainObject(list) && typeof list[name] === "string") return list[name]
      }
    }
    return undefined
  }
  /** `false` for what is no file of the app, `undefined` for what is not found. */
  const packaged = (from: string, specifier: string): string | false | undefined => {
    const name = /^(?:@[\w.-]+\/)?[\w.-]+/.exec(specifier)?.[0]
    if (!name) return undefined
    for (const each of above(from)) {
      const place = real(join(each, "node_modules", name))
      if (!place) continue
      if (place.split(sep).includes("node_modules")) return false
      try {
        const file = real(Bun.resolveSync(specifier, from))
        return file && relative(dir, file).split(sep).join("/")
      } catch {
        return undefined
      }
    }
    const version = versionOf(from, name)
    return version === undefined || LOCAL_VERSION.test(version) ? undefined : false
  }
  const answer = (from: string, written: string): string | false | undefined => {
    let specifier = written.replace(/\?.*$/, "")
    const folder = dirname(join(dir, from))
    if (/^\.{1,2}(?:\/|$)/.test(specifier)) {
      const base = resolve(folder, specifier)
      return base.split(sep).includes("node_modules") ? false : fileAt(base)
    }
    if (isAbsolute(specifier)) return undefined
    if (specifier.startsWith("#")) {
      const match = importsMatch(specifier, folder)
      if (!match) return GIVEN.test(specifier) ? false : undefined
      if (mapImportFor(specifier, folder, BROWSER) !== match.path) return undefined
      if (isAbsolute(match.path)) return fileAt(match.path)
      specifier = match.path
    }
    if (GIVEN.test(specifier) || isBuiltin(specifier)) return false
    for (const target of matched(configOf(folder), specifier)) {
      const found = fileAt(target)
      if (found) return found
    }
    if (/^[~@]\//.test(specifier)) return fileAt(join(dir, srcDir, specifier.slice(2)))
    return packaged(folder, specifier)
  }
  const find = (from: string, specifier: string) => {
    const key = `${posix.dirname(from)}\0${specifier}`
    if (!answers.has(key)) answers.set(key, answer(from, specifier))
    return answers.get(key)
  }
  return {
    text(path) {
      const own = texts.get(path)
      if (own !== undefined) return own
      if (!read.has(path)) read.set(path, isFile(join(dir, path)) ? readFileSync(join(dir, path), "utf8") : undefined)
      return read.get(path)
    },
    resolve: (from, specifier) => find(from, specifier) || undefined,
    missing: (from, specifier) => find(from, specifier) === undefined,
    places(from, pattern) {
      const folder = dirname(join(dir, from))
      const found = pattern.startsWith("/")
        ? [join(dir, pattern)]
        : /^\.{1,2}\//.test(pattern)
          ? [resolve(folder, pattern)]
          : pattern.startsWith("#")
            ? [importsMatch(pattern, folder)?.path ?? ""].filter(isAbsolute)
            : matched(configOf(folder), pattern)
      return found.map((path) => relative(dir, path).split(sep).join("/"))
    },
    matching(place) {
      const parts = place.split("/")
      const at = parts.findIndex((part) => /[*?[\]{}]/.test(part))
      const folder = parts.slice(0, at === -1 ? -1 : at)
      const glob = new Bun.Glob(parts.slice(folder.length).join("/"))
      try {
        return [...glob.scanSync({ cwd: join(dir, ...folder), onlyFiles: true })]
          .map((name) => name.split(sep))
          .filter((names) => !names.includes("node_modules"))
          .map((names) => posix.join(...folder, ...names))
          .sort()
      } catch {
        return []
      }
    },
  }
}
