import { existsSync } from "node:fs"
import { dirname, isAbsolute, resolve } from "node:path"
import { buildLogger } from "../log/index.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"
import { markedStyles, styleMark } from "../shared/style-mark.ts"
import { kitState } from "../kit/context.ts"
import { shownPath } from "../config/errors.ts"
import type { HamurContext } from "./context.ts"
import { cssModulesPlugin, sheetSource } from "./css-modules.ts"
import { scriptLoader } from "./transform-chain.ts"
import { VIRTUAL_NAMESPACE } from "./vfs.ts"

const NAMESPACE = "hamur-style-mark"
const STYLE = /\.(?:css|s[ac]ss|less|styl)$/
const RELATIVE = /^\.\.?(?:\/|$)/
const SCRIPTS = new Set<Bun.Loader>(["js", "jsx", "ts", "tsx"])
const COMMENT = /\/\*[\s\S]*?\*\//g
/** Starts the id of a stylesheet that no specifier of the client build names. */
const LOST = "\0"

export const isLost = (id: string): boolean => id.startsWith(LOST)
export const lostName = (id: string): string => id.slice(LOST.length)

interface Import {
  specifier: string
  importer: string
  /** Where a relative specifier of a file or a virtual module resolves from. */
  dir?: string
}

export interface StyleMarks {
  /** Put before every other plugin: they answer the app's own stylesheets. */
  plugins: Bun.BunPlugin[]
  /** `plugins`, import hooks placed, so a stylesheet one of them answers loads a mark too, whatever the plugin gives the server. */
  wrap(plugins: readonly Bun.BunPlugin[]): Bun.BunPlugin[]
}

const warned = new WeakMap<HamurContext, Set<string>>()

function textOf(contents: unknown): string | undefined {
  if (typeof contents === "string") return contents
  if (ArrayBuffer.isView(contents) || contents instanceof ArrayBuffer) return new TextDecoder().decode(contents)
  return undefined
}

/** The plugins of one build that loads a style mark in place of each stylesheet; an id of a mark is a specifier the client build resolves. */
export function createStyleMarks(hamur: HamurContext): StyleMarks {
  const { rootDir } = hamur.options
  const imports = new Map<string, Import[]>()
  const keyOf = (path: string, namespace: string) => `${namespace}\0${path}`

  const note = (args: Bun.OnResolveArgs, result: Bun.OnResolveResult | undefined | null) => {
    if (!result?.path || result.external) return
    const key = keyOf(result.path, result.namespace || "file")
    const found = imports.get(key) ?? []
    const dir = isAbsolute(args.importer)
      ? dirname(args.importer)
      : args.namespace === VIRTUAL_NAMESPACE
        ? args.resolveDir
        : undefined
    imports.set(key, [...found, { specifier: args.path, importer: args.importer, ...(dir ? { dir } : {}) }])
  }

  /** The file when there is one, else the import as written: the plugin that answered it here answers it in the client build. */
  const idOf = (path: string, namespace: string): string => {
    if (namespace === "file" && (existsSync(path) || existsSync(sheetSource(path)))) return path
    const found = imports.get(keyOf(path, namespace)) ?? []
    for (const { specifier, dir } of found) {
      if (!RELATIVE.test(specifier)) return specifier
      const file = dir && resolve(dir, specifier)
      if (file && existsSync(file)) return file
    }
    return namespace === "file" && !found.length ? path : LOST + (found[0]?.specifier ?? path)
  }

  const warnEmpty = ({ specifier, importer }: Import) => {
    let names = warned.get(hamur)
    if (!names) warned.set(hamur, (names = new Set()))
    if (names.has(specifier)) return
    names.add(specifier)
    buildLogger("hamur").warn(
      diagnostic("HAMUR_W1478", diagnostic("HAMUR_W1478", { file: shownPath(rootDir, importer), specifier })),
    )
  }

  /** A style language's file is marked only when a preprocessor compiles it, else a plugin loads it or the preprocessor guard refuses it. */
  const marks: Bun.BunPlugin = {
    name: "hamur-style-marks",
    setup(build) {
      const filter = kitState(hamur).stylePreprocessor ? STYLE : /\.css$/
      build.onLoad({ filter, namespace: "file" }, ({ path }) => ({
        contents: styleMark(idOf(path, "file")),
        loader: "css",
      }))
      build.onLoad({ filter: /.*/, namespace: VIRTUAL_NAMESPACE }, ({ path }) =>
        hamur.vfs.loader(path) === "css" ? { contents: styleMark(path), loader: "css" } : undefined,
      )
      build.onResolve({ filter: new RegExp(`^${NAMESPACE}:`) }, ({ path }) => ({
        path: path.slice(NAMESPACE.length + 1),
        namespace: NAMESPACE,
      }))
      build.onLoad({ filter: /.*/, namespace: NAMESPACE }, ({ path }) => ({
        contents: styleMark(decodeURIComponent(path)),
        loader: "css",
      }))
    },
  }

  const marked = (args: Bun.OnLoadArgs, result: Bun.OnLoadResult): Bun.OnLoadResult => {
    const namespace = args.namespace || "file"
    if (!result || !("contents" in result) || namespace.startsWith("hamur-")) return result
    const loader = result.loader ?? scriptLoader(args.path) ?? args.loader
    if (loader !== "css" && !SCRIPTS.has(loader)) return result
    const text = textOf(result.contents)
    if (text === undefined || markedStyles(text).length) return result
    const found = imports.get(keyOf(args.path, namespace)) ?? []
    const empty = !text.replace(COMMENT, "").trim()
    if (loader !== "css" && !STYLE.test(args.path) && !found.some(({ specifier }) => STYLE.test(specifier))) {
      if (empty && namespace !== "file" && found[0]) warnEmpty(found[0])
      return result
    }
    const id = idOf(args.path, namespace)
    if (loader === "css" || empty) return { contents: styleMark(id), loader: "css" }
    return { contents: `import "${NAMESPACE}:${encodeURIComponent(id)}";\n${text}`, loader }
  }

  const wrapped = (plugin: Bun.BunPlugin): Bun.BunPlugin => ({
    ...plugin,
    setup(build) {
      const proxy: Bun.PluginBuilder = new Proxy(build, {
        get(target, key) {
          if (key === "onResolve")
            return (constraints: Bun.PluginConstraints, callback: Bun.OnResolveCallback) => {
              target.onResolve(constraints, (args) => {
                const result = callback(args)
                if (result instanceof Promise)
                  return result.then((answer) => {
                    note(args, answer)
                    return answer
                  })
                note(args, result)
                return result
              })
              return proxy
            }
          if (key === "onLoad")
            return (constraints: Bun.PluginConstraints, callback: Bun.OnLoadCallback) => {
              target.onLoad(constraints, async (args) => marked(args, await callback(args)))
              return proxy
            }
          const value = Reflect.get(target, key)
          return typeof value === "function" ? value.bind(target) : value
        },
      })
      return plugin.setup(proxy)
    },
  })

  const plugins = [cssModulesPlugin(hamur, "server", { marks: true }), marks]
  const own = new Set(plugins.map(({ name }) => name))
  return {
    plugins,
    wrap: (given) => given.map((plugin) => (own.has(plugin.name) ? plugin : wrapped(plugin))),
  }
}
