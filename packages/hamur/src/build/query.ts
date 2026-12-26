import { diagnostic, DiagnosticError } from "../shared/diagnostics/index.ts"
import { stat } from "node:fs/promises"
import { availableParallelism } from "node:os"
import { basename, dirname, extname, join } from "node:path"
import { shownPath } from "../config/errors.ts"
import { contentType } from "../shared/static.ts"
import { META_EXTENSIONS, PLACEHOLDER_EXTENSIONS, SCRIPT_KINDS, resolveAsset, svgModules } from "./assets.ts"
import { sha256Hex } from "./asset-name.ts"
import type { HamurContext } from "./context.ts"
import { importUses, isTyped } from "./import-attributes.ts"
import { fromRealPath, namespaceFile, namespacePath, realPath } from "./paths.ts"
import {
  checkPageScriptEnv,
  checkPageScriptFile,
  PAGE_SCRIPT_EXTENSIONS,
  PageScriptImportError,
  pageScriptJob,
  pageScriptValue,
  type BuiltPageScript,
  type PageScriptJob,
  type RefusedImport,
} from "./page-script.ts"
import type { BuildTarget } from "./vfs.ts"
import { WASM_NAMESPACE } from "./wasm.ts"
import { workerUrl } from "./workers.ts"
import { adapterLabelOf } from "../kit/context.ts"
import { replaceFile } from "../server/storage/replace-file.ts"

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
  "script",
  "worker",
  "sharedworker",
  "init",
  "module",
])
const STYLE_EXTENSIONS = new Set([".css", ".scss", ".sass", ".less", ".styl"])
const WORKERS = new Set(["worker", "sharedworker"])
const WASM_FORMS = new Set(["init", "module"])
const UNKNOWN_LIST =
  "?raw, ?url, ?inline, ?script, ?worker, ?sharedworker; ?meta, ?placeholder, ?component for images; ?init, ?module for .wasm"

interface Bundled extends BuiltPageScript {
  inputs: string[]
}

interface CachedBundle extends Bundled {
  hashes: Map<string, string>
}

const bundles = new Map<string, Promise<CachedBundle>>()

const hashOf = async (file: string): Promise<string> => Bun.hash(await Bun.file(file).bytes()).toString(36)
const hashesOf = async (files: string[]) =>
  new Map(await Promise.all(files.map(async (file) => [file, await hashOf(file).catch(() => "")] as const)))

export async function stableBundle(
  file: string,
  build: () => Promise<Bundled>,
  previous?: Promise<CachedBundle>,
): Promise<CachedBundle> {
  const cached = await previous?.catch(() => undefined)
  let before = await hashesOf(cached?.inputs ?? [file])
  if (
    cached &&
    cached.inputs.every((input) => cached.hashes.get(input) && before.get(input) === cached.hashes.get(input))
  )
    return cached
  for (;;) {
    // A file timestamp rounded down to the nearest second can still belong to this build.
    const cutoff = Date.now() - 1000
    const result = await build()
    const hashes = await hashesOf(result.inputs)
    const verified = await Promise.all(
      result.inputs.map((input) => {
        if (before.has(input)) return before.get(input) === hashes.get(input)
        return stat(input).then(
          ({ ctimeMs, mtimeMs }) => ctimeMs < cutoff && mtimeMs < cutoff,
          () => false,
        )
      }),
    )
    if (verified.every(Boolean)) return { ...result, hashes }
    before = hashes
  }
}

const isScript = (file: string): boolean => SCRIPT_EXTENSIONS.has(extname(file).slice(1).toLowerCase())

/** Each query starts a separate Bun process. Pass the slot directly to the next file, even on failure. */
export function limitSubBuilds<A extends unknown[], R>(limit: number, build: (...args: A) => Promise<R>) {
  let active = 0
  const waiting: Array<() => void> = []
  return async (...args: A): Promise<R> => {
    if (active < limit) active++
    else await new Promise<void>((resolve) => waiting.push(resolve))
    try {
      return await build(...args)
    } finally {
      const next = waiting.shift()
      if (next) next()
      else active--
    }
  }
}

const run = limitSubBuilds(availableParallelism(), subBuild)

async function subBuild(
  hamur: HamurContext,
  file: string,
  shown: string,
  pageScript?: PageScriptJob,
): Promise<Bundled> {
  const script = isScript(file)
  const { rootDir, dev } = hamur.options
  const argument = JSON.stringify({ file, rootDir, script, minify: !dev, pageScript })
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
  let answer: { text?: string; map?: string; inputs?: string[]; error?: string; refused?: RefusedImport[] } = {}
  try {
    answer = JSON.parse(text)
  } catch {}
  const refused = answer.refused?.[0]
  if (refused) throw new PageScriptImportError(rootDir, file, refused, [...(answer.inputs ?? []), refused.importer])
  if (code !== 0 || answer.text === undefined)
    throw new Error(
      `${shown}: ${answer.error ?? (errors.trim() || `the ${script ? "script" : "CSS"} build exited with ${code}`)}`,
    )
  const inputs = [...new Set([file, ...(answer.inputs ?? [])])]
  return { text: answer.text, ...(answer.map === undefined ? {} : { map: answer.map }), inputs }
}

/** The bundler's text of `file`: a stylesheet as minified CSS, a script as one ES module for the browser, minified in a build; a `Bun.build` inside a plugin callback never settles (Bun 1.4.4), so a child process runs it. A cached text of a `.css` file or a script is reused while every file the build read hashes as before; a Sass, Less or Stylus file is built each time, as its partials are not in the metafile. */
async function bundleFile(
  hamur: HamurContext,
  file: string,
  shown: string,
  pageScript?: PageScriptJob,
): Promise<Bundled> {
  if (extname(file).toLowerCase() !== ".css" && !isScript(file)) return run(hamur, file, shown)
  const key = `${hamur.options.dev ? "dev" : "build"}:${file}${pageScript ? `?script:${JSON.stringify(pageScript)}` : ""}`
  const pending = stableBundle(file, () => run(hamur, file, shown, pageScript), bundles.get(key))
  bundles.set(key, pending)
  pending.catch(() => {
    if (bundles.get(key) === pending) bundles.delete(key)
  })
  return pending
}

interface Queried {
  composed?: Set<string>
  importers: Set<string>
  inputs: Set<string>
  /** Set once the file is imported with `?script`. */
  pageScript?: true
  /** The `src` of its built page script. */
  src?: string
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

/** The `src` of each page script of the last build, by real source file. */
export function pageScriptSources(hamur: HamurContext): Map<string, string> {
  return new Map(
    [...(registries.get(hamur) ?? [])].flatMap(([file, { pageScript, src }]) =>
      pageScript && src !== undefined ? [[file, src] as const] : [],
    ),
  )
}

/** The files the page scripts of the last build were built from. */
export function pageScriptInputs(hamur: HamurContext): string[] {
  return [...(registries.get(hamur)?.values() ?? [])].flatMap(({ inputs, pageScript }) =>
    pageScript ? [...inputs] : [],
  )
}

/** Whether one of `files` is a page script or a file its bundle read: what its top-level code did to the page cannot be taken back, so dev reloads. */
export function pageScriptChanged(hamur: HamurContext, files: readonly string[]): boolean {
  const changed = new Set(files.map(realPath))
  return [...(registries.get(hamur) ?? [])].some(
    ([file, { inputs, pageScript }]) =>
      pageScript && (changed.has(file) || [...inputs].some((input) => changed.has(realPath(input)))),
  )
}

/** Records that `importer` imports a module generated from `file`, so a change of `file` reaches it in dev (`hamur-wasm`). */
export function addQueryImporter(hamur: HamurContext, file: string, importer: string): void {
  queriedOf(hamur, file).importers.add(importer)
}

export function noteComposedSheets(hamur: HamurContext, file: string, inputs: Set<string>): void {
  const composed = new Set(Array.from(inputs, realPath))
  composed.delete(realPath(file))
  queriedOf(hamur, file).composed = composed
}

/** The files that import a queried file, when one of `files` is that file or, for a `.css`, a file its bundle read (dev: Bun's watcher knows neither). */
export function queryDependents(hamur: HamurContext, files: readonly string[]): string[] {
  const changed = new Set(files.map(realPath))
  const shown = fromRealPath([hamur.options.rootDir])
  const found = new Set<string>()
  for (const [file, { importers, inputs, composed }] of registries.get(hamur) ?? []) {
    if (composed && [...composed].some((input) => changed.has(input))) found.add(shown(file))
    if (changed.has(file) || [...inputs].some((input) => changed.has(realPath(input))))
      for (const importer of importers) found.add(shown(importer))
  }
  return [...found]
}

/**
 * The one plugin that parses an import query. It resolves the file part through `package.json` `imports` and answers `?raw`,
 * `?url` and `?inline` in namespace `hamur-query`; `?meta` and `?placeholder` resolve into `hamur-asset` and `?component` into the
 * adapter's module, loaded as before. `?script` is the head entry of the file's built page script. `?worker` and `?sharedworker` are a constructor of the worker's URL in the client and a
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
      const svgModule = svgModules(hamur)
      build.onResolve(
        { filter: QUERY_FILTER },
        async ({ path, importer, resolveDir, kind, namespace, with: attributes }) => {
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
          if (name === "script") {
            if (!PAGE_SCRIPT_EXTENSIONS.has(extension))
              throw new DiagnosticError(
                "HAMUR_E1479",
                diagnostic("HAMUR_E1479", { specifier: shown }),
                importer ? { at: shownPath(rootDir, importer) } : undefined,
              )
            checkPageScriptFile(hamur, file, importer, path)
          }
          if (WASM_FORMS.has(name) && extension !== "wasm") throw fail(importer, shown, `?${name} takes .wasm files`)
          if (isTyped(attributes)) {
            const source = await Bun.file(importer)
              .text()
              .catch(() => "")
            const use = importUses(source, importer)
              .get(path)
              ?.find(({ type }) => type === attributes!.type)
            throw new DiagnosticError("HAMUR_E1421", diagnostic("HAMUR_E1421", { name }), {
              at: `${shownPath(rootDir, importer)}${use ? `:${use.line}:${use.column}` : ""}`,
            })
          }
          if (name === "meta" || name === "placeholder")
            return { path: namespacePath(rootDir, `${file}?${name}`), namespace: IMAGE_NAMESPACE }
          if (name === "component") {
            if (!hamur.adapter.svgComponent) {
              throw new DiagnosticError(
                "HAMUR_E1422",
                diagnostic("HAMUR_E1422", { adapter: adapterLabelOf(hamur), specifier: JSON.stringify(specifier) }),
                importer ? { at: shownPath(rootDir, importer) } : undefined,
              )
            }
            return { path: await svgModule(file) }
          }
          if (importer && (!namespace || namespace === "file") && !WORKERS.has(name))
            queried(file).importers.add(importer)
          if (WASM_FORMS.has(name))
            return { path: namespacePath(rootDir, `${file}?${name}`), namespace: WASM_NAMESPACE }
          return { path: namespacePath(rootDir, `${file}?${query}`), namespace: NAMESPACE }
        },
      )

      const noteInputs = (file: string, inputs: Iterable<string>): void => void (queried(file).inputs = new Set(inputs))
      const bundled = async (file: string): Promise<string> => {
        const { text, inputs } = await bundleFile(hamur, file, shownPath(rootDir, file))
        noteInputs(file, inputs)
        return text
      }

      const pageScript = async (file: string): Promise<string> => {
        queried(file).pageScript = true
        try {
          const built = await bundleFile(hamur, file, shownPath(rootDir, file), pageScriptJob(hamur, file))
          noteInputs(file, built.inputs)
          await checkPageScriptEnv(hamur, built.inputs, built.text)
          const value = await pageScriptValue(hamur, file, built, async (text) => url(await written(file, text)))
          queried(file).src = value.src
          return JSON.stringify(value)
        } catch (error) {
          if (error instanceof PageScriptImportError) noteInputs(file, error.inputs)
          throw error
        }
      }

      /** The file that holds `text`, what `file` was built into. */
      const written = async (file: string, text: string): Promise<string> => {
        const extension = isScript(file) ? ".js" : ".css"
        const target = join(buildDir, "query", sha256Hex(text), basename(file, extname(file)) + extension)
        if (!(await Bun.file(target).exists())) {
          // The client and server builds write the same file at once; a rename never shows the other a partial one.
          const temporary = `${target}.${process.pid}-${Math.random().toString(36).slice(2)}.tmp`
          await Bun.write(temporary, text)
          await replaceFile(temporary, target, text)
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
        if (query === "script") return { contents: `export default ${await pageScript(file)};`, loader: "js" }
        let value: string
        if (query === "raw") value = await Bun.file(file).text()
        else if (query === "url") value = await url(built ? await written(file, await bundled(file)) : file)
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
export function workerModule(hamur: HamurContext, file: string, query: string, target: BuildTarget): string {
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
    url = `workerURL ??= URL.createObjectURL(new Blob([${text}], { type: "text/javascript" }))`
  } else url = JSON.stringify(workerUrl(hamur, file))
  const declaration = form === "inline" ? "let workerURL; " : ""
  const options = name === "sharedworker" ? '(typeof options === "string" ? { name: options } : options)' : "options"
  return `${declaration}export default class extends ${base} { constructor(options) { super(${url}, { type: "module", ...${options} }); } }`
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
          "HAMUR_E1423",
          diagnostic("HAMUR_E1423", { path: JSON.stringify(path), query, list: UNKNOWN_LIST }),
          importer ? { at: shownPath(hamur.options.rootDir, importer) } : undefined,
        )
      })
    },
  }
}
