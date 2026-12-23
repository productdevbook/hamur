import { existsSync, readFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { realPath } from "./paths.ts"

const NAMESPACE = "hamur-names"
const CORE: Record<string, string> = {
  "hamur/app": join(import.meta.dir, "../app/index.ts"),
  "hamur/adapter": join(import.meta.dir, "../adapter/index.ts"),
}
const BARREL = /^(?:hamur\/(?:app|adapter)|@hamur\/adapter-[\w-]+)$/

interface Source {
  file: string
  name: string
}

interface Barrel {
  values: Map<string, Source>
  types: Set<string>
}

const NAMED = /\b(import|export)\s*(type\s*)?\{([^}]*)\}\s*from\s*["']([^"']+)["']/g

function listed(text: string): Array<{ from: string; to: string; type: boolean }> {
  return text
    .replace(/\/\*[^]*?\*\/|\/\/.*$/gm, "")
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const type = /^type\s+(?!as\b)/.test(part)
      const [from, to] = part.replace(/^type\s+(?!as\b)/, "").split(/\s+as\s+/)
      return { from: from!, to: to ?? from!, type }
    })
}

const barrels = new Map<string, Barrel>()

function barrelOf(file: string): Barrel {
  let barrel = barrels.get(file)
  if (barrel) return barrel
  barrel = { values: new Map(), types: new Set() }
  barrels.set(file, barrel)
  for (const [, , allTypes, names, specifier] of readFileSync(file, "utf8").matchAll(NAMED))
    for (const { from, to, type } of listed(names!))
      if (allTypes || type) barrel.types.add(to)
      else barrel.values.set(to, takenFrom(file, specifier!, from) ?? { file, name: to })
  return barrel
}

/** What `name` of `specifier` is in a module that takes it from there; `undefined` for a package that is no barrel here. */
function takenFrom(file: string, specifier: string, name: string): Source | undefined {
  if (specifier.startsWith(".")) return sourceOf({ file: join(dirname(file), specifier), name })
  const core = CORE[specifier]
  return core === undefined ? undefined : barrelOf(core).values.get(name)
}

/** The module that declares the name, past each module that only passes it on. */
function sourceOf(source: Source): Source {
  if (!source.file.endsWith(".ts")) return source
  for (const [, keyword, , names, specifier] of readFileSync(source.file, "utf8").matchAll(NAMED)) {
    if (keyword !== "export" || !specifier!.startsWith(".")) continue
    const found = listed(names!).find(({ to }) => to === source.name)
    if (found) return sourceOf({ file: join(dirname(source.file), specifier!), name: found.from })
  }
  return source
}

/** The values `code` takes by name from `specifier`; `undefined` when it takes the module whole or a name the barrel lacks. */
export function namesTaken(code: string, specifier: string, barrel: Barrel): string[] | undefined {
  const quoted = new RegExp(`(?:\\bfrom\\s*|\\bimport\\s*)["']${specifier}["']`, "g")
  const names = new Set<string>()
  let named = 0
  for (const [, , allTypes, text, from] of code.matchAll(NAMED)) {
    if (from !== specifier) continue
    named++
    if (allTypes) continue
    for (const { from: name, type } of listed(text!)) {
      if (type || barrel.types.has(name)) continue
      if (!barrel.values.has(name)) return undefined
      names.add(name)
    }
  }
  return named > 0 && named === [...code.matchAll(quoted)].length ? [...names].sort() : undefined
}

/**
 * `imports` answers an import of `hamur/app`, `hamur/adapter` or an adapter with a module of the names its importer takes, so a
 * chunk gets the modules of those names and none of what another file of the build takes from the same barrel. `read` wraps each
 * plugin that loads files: the importer's text is the one the bundler parses, with the imports a transform wrote.
 */
export function barrelNames(): { imports: Bun.BunPlugin; read(plugin: Bun.BunPlugin): Bun.BunPlugin } {
  const loaded = new Map<string, string>()
  const files = new Map<string, string>()
  /** The barrel `specifier` is to `importer`; `undefined` for a second copy of the package, which keeps its whole module. */
  const barrelFile = (specifier: string, importer: string): string | undefined => {
    const file = realPath(Bun.resolveSync(specifier, dirname(importer)))
    const known = files.get(specifier) ?? (CORE[specifier] ? realPath(CORE[specifier]) : file)
    files.set(specifier, known)
    return known === file ? file : undefined
  }
  const textOf = (importer: string): string | undefined => {
    const known = loaded.get(importer)
    if (known !== undefined) return known
    return existsSync(importer) ? readFileSync(importer, "utf8") : undefined
  }
  return {
    imports: {
      name: "hamur:barrel-names",
      setup(build) {
        build.onResolve({ filter: BARREL }, ({ path, importer, kind }) => {
          if (kind !== "import-statement" || !importer || !existsSync(importer)) return undefined
          const text = textOf(importer)
          const file = text === undefined ? undefined : barrelFile(path, importer)
          const names = file === undefined ? undefined : namesTaken(text!, path, barrelOf(file))
          return names && { path: `${path}?${names.join(",")}`, namespace: NAMESPACE }
        })
        build.onLoad({ filter: /.*/, namespace: NAMESPACE }, ({ path }) => {
          const [specifier, names] = path.split("?")
          const { values } = barrelOf(files.get(specifier!)!)
          const lines = names!
            .split(",")
            .filter(Boolean)
            .map((name) => {
              const { file, name: own } = values.get(name)!
              return `export { ${own === name ? name : `${own} as ${name}`} } from ${JSON.stringify(file)};`
            })
          return { contents: lines.join("\n") || "export {};", loader: "js" }
        })
      },
    },
    read: (plugin) => ({
      ...plugin,
      setup(build) {
        const proxy: Bun.PluginBuilder = new Proxy(build, {
          get(target, key) {
            if (key === "onLoad")
              return (constraints: Bun.PluginConstraints, callback: Bun.OnLoadCallback) => {
                target.onLoad(constraints, async (args) => {
                  const result = await callback(args)
                  if (result && "contents" in result && typeof result.contents === "string")
                    loaded.set(args.path, result.contents)
                  return result
                })
                return proxy
              }
            const value = Reflect.get(target, key)
            return typeof value === "function" ? value.bind(target) : value
          },
        })
        return plugin.setup(proxy)
      },
    }),
  }
}
