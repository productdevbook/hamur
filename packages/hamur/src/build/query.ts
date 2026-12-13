import { diagnostic, DiagnosticError } from "../shared/diagnostics/index.ts"
import { rename } from "node:fs/promises"
import { basename, dirname, extname, join } from "node:path"
import { shownPath } from "../config/errors.ts"
import { contentType } from "../shared/static.ts"
import { META_EXTENSIONS, PLACEHOLDER_EXTENSIONS, SCRIPT_KINDS, resolveAsset, sha256Hex, svgModules } from "./assets.ts"
import type { HamurContext } from "./context.ts"
import { createImportReader } from "./import-attributes.ts"
import { fromRealPath, namespaceFile, namespacePath, realPath } from "./paths.ts"
import type { BuildTarget } from "./vfs.ts"
import { WASM_NAMESPACE } from "./wasm.ts"
import { workerUrl } from "./workers.ts"
import { adapterLabelOf } from "../kit/context.ts"

export const QUERY_NAMESPACE = "hamur-query"
const NAMESPACE = QUERY_NAMESPACE
const IMAGE_NAMESPACE = "hamur-asset"
const SUB_BUILD = join(import.meta.dir, "sub-build.ts")
const QUERY_FILTER = /\?[a-z][a-z-]*(?:&[a-z]+)?$/
export const SCRIPT_EXTENSIONS = new Set(["js", "mjs", "cjs", "ts", "mts", "cts", "jsx", "tsx"])
const CLAIMED = new Set([
  "raw",
  "url",
  "inline",
  "meta",
  "placeholder",
  "component",
  "no-inline",
  "worker",
  "sharedworker",
  "init",
  "module",
])
const STYLE_EXTENSIONS = new Set([".css", ".scss", ".sass", ".less", ".styl"])
const WORKERS = new Set(["worker", "sharedworker"])
const WASM_FORMS = new Set(["init", "module"])
const UNKNOWN_LIST =
  "?raw, ?url, ?inline, ?worker, ?sharedworker; ?meta, ?placeholder, ?component for images; ?init, ?module for .wasm"

interface Bundled {
  text: string
  inputs: Map<string, string>
}

const bundles = new Map<string, Promise<Bundled>>()

const hashOf = async (file: string): Promise<string> => Bun.hash(await Bun.file(file).bytes()).toString(36)
const unchanged = async (bundled: Bundled): Promise<boolean> =>
  (
    await Promise.all(
      [...bundled.inputs].map(([file, hash]) =>
        hashOf(file).then(
          (now) => now === hash,
          () => false,
        ),
      ),
    )
  ).every(Boolean)

const isScript = (file: string): boolean => SCRIPT_EXTENSIONS.has(extname(file).slice(1).toLowerCase())

async function run(hamur: HamurContext, file: string, shown: string): Promise<Bundled> {
  const script = isScript(file)
  const argument = JSON.stringify({ file, rootDir: hamur.options.rootDir, script, minify: !hamur.options.dev })
  const child = Bun.spawn([process.execPath, SUB_BUILD, argument], {
    cwd: dirname(file),
    stdin: "ignore",
    stdout: "pipe",
    stderr: "pipe",
  })
  const [text, errors, code] = await Promise.all([
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
    child.exited,
  ])
  let answer: { text?: string; inputs?: string[]; error?: string } = {}
  try {
    answer = JSON.parse(text)
  } catch {}
  if (code !== 0 || answer.text === undefined)
    throw new Error(
      `${shown}: ${answer.error ?? (errors.trim() || `the ${script ? "script" : "CSS"} build exited with ${code}`)}`,
    )
  const inputs = new Map<string, string>()
  for (const input of new Set([file, ...(answer.inputs ?? [])])) inputs.set(input, await hashOf(input).catch(() => ""))
  return { text: answer.text, inputs }
}

/** The bundler's text of `file`: a stylesheet as minified CSS, a script as one ES module for the browser, minified in a build; a `Bun.build` inside a plugin callback never settles (Bun 1.4.4), so a child process runs it. A cached text of a `.css` file or a script is reused while every file the build read hashes as before; a Sass, Less or Stylus file is built each time, as its partials are not in the metafile. */
async function bundleFile(hamur: HamurContext, file: string, shown: string): Promise<Bundled> {
  if (extname(file).toLowerCase() !== ".css" && !isScript(file)) return run(hamur, file, shown)
  const key = `${hamur.options.dev ? "dev" : "build"}:${file}`
  const cached = bundles.get(key)
  if (cached) {
    const entry = await cached.catch(() => undefined)
    if (entry && (await unchanged(entry))) return entry
  }
  const pending = run(hamur, file, shown)
  if (bundles.get(key) === cached) bundles.set(key, pending)
  pending.catch(() => {
    if (bundles.get(key) === pending) bundles.delete(key)
  })
  return pending
}

interface Queried {
  importers: Set<string>
  inputs: Set<string>
}

const registries = new WeakMap<HamurContext, Map<string, Queried>>()

function queriedOf(hamur: HamurContext, file: string): Queried {
  let registry = registries.get(hamur)
  if (!registry) registries.set(hamur, (registry = new Map()))
  const key = realPath(file)
  let entry = registry.get(key)
  if (!entry) registry.set(key, (entry = { importers: new Set(), inputs: new Set() }))
  return entry
}

/** Every file a queried import was built from, with the files its bundle read. */
export function queryInputs(hamur: HamurContext): string[] {
  const shown = fromRealPath([hamur.options.rootDir])
  return [...(registries.get(hamur) ?? [])].flatMap(([file, { inputs }]) => [file, ...inputs].map(shown))
}

/** Records that `importer` imports a module generated from `file`, so a change of `file` reaches it in dev (`hamur-wasm`). */
export function addQueryImporter(hamur: HamurContext, file: string, importer: string): void {
  queriedOf(hamur, file).importers.add(importer)
}

/** The files that import a queried file, when one of `files` is that file or, for a `.css`, a file its bundle read (dev: Bun's watcher knows neither). */
export function queryDependents(hamur: HamurContext, files: readonly string[]): string[] {
  const changed = new Set(files.map(realPath))
  const shown = fromRealPath([hamur.options.rootDir])
  const found = new Set<string>()
  for (const [file, { importers, inputs }] of registries.get(hamur) ?? []) {
    if (changed.has(file) || [...inputs].some((input) => changed.has(realPath(input))))
      for (const importer of importers) found.add(shown(importer))
  }
  return [...found]
}

/**
 * The one plugin that parses an import query. It resolves the file part through `package.json` `imports` and answers `?raw`,
 * `?url` and `?inline` in namespace `hamur-query`; `?meta` and `?placeholder` resolve into `hamur-asset` and `?component` into the
 * adapter's module, loaded as before. `?worker` and `?sharedworker` are a constructor of the worker's URL in the client and a
 * class that throws on the server. `?init` and `?module` of a `.wasm` file resolve into `hamur-wasm`. A query it does not know is left to later plugins and, last, to `queryGuard`.
 * `url` is the asset URL writer of the build or of dev.
 */
export function queryPlugin(
  hamur: HamurContext,
  url: (file: string) => Promise<string>,
  target: BuildTarget,
): Bun.BunPlugin {
  const { rootDir, buildDir } = hamur.options
  const queried = (file: string): Queried => queriedOf(hamur, file)
  const fail = (importer: string, subject: string, message: string) =>
    new Error(`${importer ? `${shownPath(rootDir, importer)}: ` : ""}${subject}: ${message}`)
  return {
    name: "hamur-query",
    setup(build) {
      const read = createImportReader()
      const svgModule = svgModules(hamur)
      build.onResolve({ filter: QUERY_FILTER }, async ({ path, importer, resolveDir, kind, namespace }) => {
        if (!SCRIPT_KINDS.has(kind)) return undefined
        const at = path.indexOf("?")
        const query = path.slice(at + 1)
        const name = query.split("&")[0]!
        if (!CLAIMED.has(name)) return undefined
        const specifier = path.slice(0, at)
        const file = resolveAsset(hamur, specifier, resolveDir)
        if (!file) return undefined
        const shown = JSON.stringify(path)
        if (name === "no-inline")
          throw fail(
            importer,
            shown,
            "?no-inline is not needed: an imported asset is always a URL in Hamur; use ?url or no query",
          )
        if (query.includes("&") && !(WORKERS.has(name) && (query === `${name}&url` || query === `${name}&inline`)))
          throw fail(importer, shown, "one query per import (?worker&url and ?worker&inline are the only pairs)")
        const extension = extname(file).slice(1).toLowerCase()
        if (name === "meta" && !META_EXTENSIONS.has(extension))
          throw fail(importer, shown, "?meta takes PNG, JPEG, GIF, WebP, AVIF or SVG files")
        if (name === "placeholder" && !PLACEHOLDER_EXTENSIONS.has(extension))
          throw fail(importer, shown, "?placeholder takes PNG, JPEG, WebP or GIF files")
        if (name === "component" && extension !== "svg") throw fail(importer, shown, "?component takes .svg files")
        if (WORKERS.has(name) && !SCRIPT_EXTENSIONS.has(extension))
          throw fail(importer, shown, `?${name} takes .js, .mjs, .cjs, .ts, .mts, .cts, .jsx or .tsx files`)
        if (WASM_FORMS.has(name) && extension !== "wasm") throw fail(importer, shown, `?${name} takes .wasm files`)
        const typed = read(importer, namespace, path)?.find((use) => use.type !== "file")
        if (typed)
          throw new DiagnosticError("HAMUR_E1420", diagnostic("HAMUR_E1420", { name }), {
            at: `${shownPath(rootDir, importer)}:${typed.line}:${typed.column}`,
          })
        if (name === "meta" || name === "placeholder")
          return { path: namespacePath(rootDir, `${file}?${name}`), namespace: IMAGE_NAMESPACE }
        if (name === "component") {
          if (!hamur.adapter.svgComponent) {
            throw new DiagnosticError(
              "HAMUR_E1421",
              diagnostic("HAMUR_E1421", { adapter: adapterLabelOf(hamur), specifier: JSON.stringify(specifier) }),
              importer ? { at: shownPath(rootDir, importer) } : undefined,
            )
          }
          return { path: await svgModule(file) }
        }
        if (importer && (!namespace || namespace === "file") && !WORKERS.has(name))
          queried(file).importers.add(importer)
        if (WASM_FORMS.has(name)) return { path: namespacePath(rootDir, `${file}?${name}`), namespace: WASM_NAMESPACE }
        return { path: namespacePath(rootDir, `${file}?${query}`), namespace: NAMESPACE }
      })

      const bundled = async (file: string): Promise<string> => {
        const { text, inputs } = await bundleFile(hamur, file, shownPath(rootDir, file))
        const entry = queried(file)
        entry.inputs.clear()
        for (const input of inputs.keys()) entry.inputs.add(input)
        return text
      }

      const builtFile = async (file: string): Promise<string> => {
        const text = await bundled(file)
        const extension = isScript(file) ? ".js" : ".css"
        const target = join(buildDir, "query", sha256Hex(text), basename(file, extname(file)) + extension)
        if (!(await Bun.file(target).exists())) {
          // The client and server builds write the same file at once; a rename never shows the other a partial one.
          const temporary = `${target}.${process.pid}-${Math.random().toString(36).slice(2)}.tmp`
          await Bun.write(temporary, text)
          await rename(temporary, target)
        }
        return target
      }
      build.onLoad({ filter: /.*/, namespace: NAMESPACE }, async (args) => {
        const path = namespaceFile(rootDir, args.path)
        const at = path.lastIndexOf("?")
        const file = path.slice(0, at)
        const query = path.slice(at + 1)
        if (WORKERS.has(query.split("&")[0]!))
          return { contents: workerModule(hamur, file, query, target), loader: "js" }
        const built = STYLE_EXTENSIONS.has(extname(file).toLowerCase()) || isScript(file)
        let value: string
        if (query === "raw") value = await Bun.file(file).text()
        else if (query === "url") value = await url(built ? await builtFile(file) : file)
        else if (built) value = await bundled(file)
        else value = `data:${contentType(file)};base64,${Buffer.from(await Bun.file(file).bytes()).toString("base64")}`
        return { contents: `export default ${JSON.stringify(value)};`, loader: "js" }
      })
    },
  }
}

/**
 * `?worker` and `?sharedworker`, their `&url` (the worker's URL) and `&inline` (a `Blob` URL of its text); a
 * component that imports one still renders on the server, where `&url` is an empty string.
 */
function workerModule(hamur: HamurContext, file: string, query: string, target: BuildTarget): string {
  const [name, form] = query.split("&") as [string, string | undefined]
  if (target === "server") {
    if (form === "url") return `export default "";`
    const message = `${shownPath(hamur.options.rootDir, file)}?${query} runs in the browser only`
    return `export default class { constructor() { throw new Error(${JSON.stringify(message)}); } }`
  }
  if (form === "url") return `export default ${JSON.stringify(workerUrl(hamur, file))};`
  const base = name === "sharedworker" ? "SharedWorker" : "Worker"
  let url: string
  if (form === "inline") {
    // A dev worker is served, not embedded: the Blob imports it by its absolute URL, so the overlay hook and source maps still apply.
    const text = hamur.options.dev
      ? `"import " + JSON.stringify(new URL(${JSON.stringify(workerUrl(hamur, file))}, location.href).href) + ";"`
      : JSON.stringify(workerUrl(hamur, file, "inline"))
    url = `URL.createObjectURL(new Blob([${text}], { type: "text/javascript" }))`
  } else url = JSON.stringify(workerUrl(hamur, file))
  return `export default class extends ${base} { constructor(options) { super(${url}, { type: "module", ...options }); } }`
}

/** The last plugin; an import whose query no plugin resolved fails with the one list of every query Hamur knows. */
export function queryGuard(hamur: HamurContext): Bun.BunPlugin {
  return {
    name: "hamur-query-guard",
    setup(build) {
      build.onResolve({ filter: QUERY_FILTER }, ({ path, importer, kind }) => {
        if (!SCRIPT_KINDS.has(kind)) return undefined
        const query = path.slice(path.indexOf("?") + 1)
        const name = query.split("&")[0]!
        if (CLAIMED.has(name)) return undefined
        throw new DiagnosticError(
          "HAMUR_E1422",
          diagnostic("HAMUR_E1422", { path: JSON.stringify(path), query, list: UNKNOWN_LIST }),
          importer ? { at: shownPath(hamur.options.rootDir, importer) } : undefined,
        )
      })
    },
  }
}
