import type { BunPlugin } from "bun"
import { realpathSync } from "node:fs"
import { basename, join, posix, relative, win32 } from "node:path"
import { styleMark, type AdapterBuildContext, type AdapterTransform } from "hamur/adapter"
import { createCompiler, devServerComponents } from "hamur/adapter/internal"
import { DiagnosticError, slashPath } from "hamur/kit"
import { HAMUR_E4201 } from "./diagnostics/HAMUR_E4201.ts"
import { compile, compileModule, parse, preprocess } from "svelte/compiler"

const STYLE_NS = "hamur-svelte-style"
const WINDOWS = /^[A-Za-z]:[\\/]/
const NODE_MODULES = /[\\/]node_modules[\\/]/
const HMR_RUNTIME = join(import.meta.dir, "runtime/hmr.ts")
const CLIENT_RUNTIME = join(import.meta.dir, "runtime/client.ts")
const HYDRATION_DEV = join(import.meta.dir, "runtime/hydration-dev.ts")
const HEAD_TITLE = join(import.meta.dir, "HeadTitle.svelte")
const AWAIT = join(import.meta.dir, "Await.svelte")
const AWAIT_ASYNC = join(import.meta.dir, "AwaitAsync.svelte")
const PREPROCESSED: Record<string, string> = {
  scss: "sass",
  sass: "sass",
  less: "less",
  styl: "stylus",
  stylus: "stylus",
}
const STYLE_TAG = /<style\b([^>]*)>/g
const LANG_ATTRIBUTE = /\blang\s*=\s*["']?(\w+)/
const STYLE_BLOCK = /(<style\b[^>]*>)([\s\S]*?)(<\/style>)/g
const DEFAULT_EXPORT = /^export default (\w+);$/gm
/** Imports whose namespace says nothing about code: Svelte itself, Hamur's virtual modules, styles, assets and data. */
const NOT_A_MODULE =
  /^svelte(?:\/|$)|^#hamur\/|\.(?:css|scss|sass|less|styl|svg|png|jpe?g|gif|webp|avif|ico|json|txt|md|wasm|html)(?:\?.*)?$|\?/i

interface MarkupNode {
  type?: string
  name?: string
  data?: string
  start: number
  end: number
  expression?: { name?: string }
  fragment?: { nodes: MarkupNode[] }
}

interface TitleRoot {
  fragment: unknown
  instance: { content: { start: number } } | null
  module: { content: { start: number } } | null
}

/** The local names under which a script imports `DevOnly` from this adapter. */
function devOnlyNames(source: string): Set<string> {
  const names = new Set<string>()
  for (const found of source.matchAll(/import\s*\{([^}]*)\}\s*from\s*["']@hamur\/adapter-svelte["']/g)) {
    for (const part of found[1]!.split(",")) {
      const [imported, local = imported] = part
        .trim()
        .split(/\s+as\s+/)
        .map((name) => name.trim())
      if (imported === "DevOnly" && local) names.add(local)
    }
  }
  return names
}

/** Svelte parses a `<style>` block as CSS and throws on Sass or Less text; blanking it keeps every offset. */
const withoutStyles = (source: string): string =>
  source.replace(
    STYLE_BLOCK,
    (_, open: string, body: string, close: string) => `${open}${body.replace(/[^\n]/g, " ")}${close}`,
  )

/** Production: empties every `<DevOnly>` of the markup except its `fallback` snippet; the removed text leaves its line breaks. */
export function dropDevOnlyMarkup(source: string): string {
  const names = devOnlyNames(source)
  if (!names.size) return source
  let root: { fragment: unknown }
  try {
    root = parse(source, { modern: true }) as unknown as typeof root
  } catch {
    return source
  }
  const cuts: Array<[number, number]> = []
  const seen = new Set<object>()
  const visit = (node: unknown): void => {
    if (typeof node !== "object" || node === null || seen.has(node)) return
    seen.add(node)
    if (Array.isArray(node)) return node.forEach(visit)
    const element = node as MarkupNode
    if (element.type === "Component" && element.name !== undefined && names.has(element.name) && element.fragment) {
      for (const child of element.fragment.nodes) {
        if (child.type === "SnippetBlock" && child.expression?.name === "fallback") visit(child)
        else cuts.push([child.start, child.end])
      }
      return
    }
    for (const [key, value] of Object.entries(node)) if (key !== "metadata" && key !== "parent") visit(value)
  }
  visit(root.fragment)
  let out = source
  for (const [start, end] of cuts.sort((a, b) => b[0] - a[0]))
    out = `${out.slice(0, start)}${out.slice(start, end).replace(/[^\n]/g, "")}${out.slice(end)}`
  return out
}

/**
 * A `<title>` in `<svelte:head>` becomes this adapter's `HeadTitle`, so Hamur's head is the one that writes the
 * document's title, on the server and in the browser. No line moves; a source that does not parse is returned as it is.
 */
export function titleToHead(source: string, component = HEAD_TITLE): string {
  if (!source.includes("<svelte:head") || !source.includes("<title")) return source
  let root: TitleRoot
  try {
    root = parse(withoutStyles(source), { modern: true }) as unknown as TitleRoot
  } catch {
    return source
  }
  const edits: Array<[start: number, end: number, text: string]> = []
  const seen = new Set<object>()
  const visit = (node: unknown): void => {
    if (typeof node !== "object" || node === null || seen.has(node)) return
    seen.add(node)
    if (Array.isArray(node)) return node.forEach(visit)
    const { type, start, end, fragment } = node as MarkupNode
    if (type === "TitleElement") {
      const parts = fragment!.nodes
      const only = parts.length === 1 && parts[0]!.type === "ExpressionTag"
      const text = parts
        .map((part) => {
          const written = source.slice(part.start, part.end)
          return part.type === "Text" ? written.replaceAll('"', "&quot;") : written
        })
        .join("")
      edits.push([start, end, `<Hamur__Title title=${only ? text : `"${text}"`} />`])
      return
    }
    for (const [key, value] of Object.entries(node)) if (key !== "metadata" && key !== "parent") visit(value)
  }
  visit(root.fragment)
  if (!edits.length) return source
  const load = `import Hamur__Title from ${JSON.stringify(component)};`
  const script = root.instance ?? root.module
  if (script) edits.push([script.content.start, script.content.start, load])
  else edits.push([0, 0, `<script>${load}</script>`])
  let out = source
  for (const [start, end, text] of edits.sort((a, b) => b[0] - a[0]))
    out = `${out.slice(0, start)}${text}${out.slice(end)}`
  return out
}

/**
 * The source locator, dev only: gives the markup's single root element, when it is a plain HTML element, `data-hamur-src="<file>:<line>:<column>"`.
 * The insertion stays on its line, so no line moves; a source that does not parse is returned as it is.
 */
export function locateRootElement(source: string, file: string): string {
  let root: { fragment: { nodes: MarkupNode[] } }
  try {
    root = parse(withoutStyles(source), { filename: file, modern: true }) as unknown as typeof root
  } catch {
    return source
  }
  const significant = root.fragment.nodes.filter((node) =>
    node.type === "Text" ? (node.data ?? "").trim() !== "" : node.type !== "Comment" && node.type !== "SnippetBlock",
  )
  const [node] = significant
  if (significant.length !== 1 || node!.type !== "RegularElement") return source
  const before = source.slice(0, node!.start)
  const line = before.split("\n").length
  const column = node!.start - (before.lastIndexOf("\n") + 1) + 1
  const at = node!.start + 1 + node!.name!.length
  return `${source.slice(0, at)} data-hamur-src="${file}:${line}:${column}"${source.slice(at)}`
}

const ESM_ENV_IMPORT = /import\s*\{([^}]*)\}\s*from\s*(["'])esm-env\2\s*;?/g
const ESM_ENV_VALUES: Record<string, string> = { DEV: "false", BROWSER: "true", NODE: "false" }

/** A production client reads svelte's `DEV`, `BROWSER` and `NODE` as constants, so the minifier drops the dev branches. */
export function foldEsmEnv(source: string): string {
  return source.replace(ESM_ENV_IMPORT, (whole, list: string) => {
    const declarations: string[] = []
    for (const part of list.split(",")) {
      if (part.trim() === "") continue
      const match = /^\s*(\w+)(?:\s+as\s+(\w+))?\s*$/.exec(part)
      const value = match && ESM_ENV_VALUES[match[1]!]
      if (!match || value === undefined) return whole
      declarations.push(`${match[2] ?? match[1]} = ${value}`)
    }
    return declarations.length === 0 ? whole : `const ${declarations.join(", ")};`
  })
}

interface SvelteDiagnostic {
  message: string
  code?: string
  start?: { line: number; column: number }
}

/** Direct callers get a code frame. The loader also passes the original position to Bun. */
function located(
  error: unknown,
  path: string,
  source: string,
  rootDir: string | undefined,
  lineOf: (line: number) => number = (line) => line,
): unknown {
  const { message, code, start: compiled } = (error ?? {}) as Partial<SvelteDiagnostic>
  if (typeof message !== "string" || typeof compiled?.line !== "number" || typeof compiled.column !== "number")
    return error
  const start = { line: lineOf(compiled.line), column: compiled.column }
  const shown = rootDir === undefined ? path : relative(rootDir, path)
  const file = shown === "" || shown.startsWith("..") ? path : slashPath(shown)
  // Svelte's line is 1-based and its column 0-based.
  const column = start.column + 1
  const [first, ...rest] = message.split("\n")
  const lineText = source.split(/\r?\n/)[start.line - 1]
  const lines = [`${file}:${start.line}:${column}: ${first}`]
  if (lineText !== undefined) {
    const gutter = String(start.line)
    const pad = [...lineText.slice(0, start.column)].map((char) => (char === "\t" ? "\t" : " ")).join("")
    lines.push(`  ${gutter} | ${lineText}`, `  ${" ".repeat(gutter.length)} | ${pad}^`)
  }
  return Object.assign(new Error([...lines, ...rest].join("\n"), { cause: error }), {
    code,
    pluginLocation: { file: path, ...start, lineText, length: 1 },
  })
}

interface RawMap {
  version: number
  sources: string[]
  sourcesContent?: string[]
  mappings: string
  names: string[]
}

/** `code` ends with its map, pointing at `written` (the file as authored), named from its own folder as a map's sources are; `shift` empty lines were put above the compiled code. */
export function withInlineMap(code: string, map: RawMap | null, path: string, written: string, shift = 0): string {
  if (!map) return code
  const inline = {
    ...map,
    sources: [basename(path)],
    sourcesContent: [written],
    mappings: ";".repeat(shift) + map.mappings,
  }
  return `${code}\n//# sourceMappingURL=data:application/json;base64,${Buffer.from(JSON.stringify(inline)).toString("base64")}`
}

const ASYNC_HINT = "Svelte async SSR is experimental: set experimental.svelteAsync: true"

/** Svelte's own `experimental_async` error, followed by the line naming the key. */
function hinted(error: unknown): unknown {
  if ((error as Partial<SvelteDiagnostic> | null)?.code !== "experimental_async") return error
  ;(error as Error).message += `\n${ASYNC_HINT}`
  return error
}

/** A component whose style blocks went through `preprocessStyle`: `code` is what `compile` reads, `original` what it was made from, `blocks` maps lines back to `original`. */
export interface Preprocessed {
  code: string
  original: string
  map: string | object | undefined
  blocks: Array<{ line: number; before: number; after: number }>
}

/** `<style lang="scss" | "sass" | "less" | "styl" | "stylus">` blocks go through the build's style preprocessor, `undefined` when no block needs one. */
export async function preprocessStyles(
  source: string,
  path: string,
  preprocessStyle: AdapterBuildContext["preprocessStyle"],
): Promise<Preprocessed | undefined> {
  const langs = [...source.matchAll(STYLE_TAG)]
    .map((tag) => LANG_ATTRIBUTE.exec(tag[1]!)?.[1])
    .filter((lang): lang is string => lang !== undefined && lang in PREPROCESSED)
  if (langs.length === 0) return undefined
  const lines = (text: string) => text.split("\n").length - 1
  const blocks: Preprocessed["blocks"] = []
  let cursor = 0
  const processed = await preprocess(
    source,
    {
      name: "hamur-style",
      async style({ content, attributes }) {
        const at = source.indexOf(content, cursor)
        cursor = at + content.length
        const lang = String(attributes.lang ?? "")
        if (!(lang in PREPROCESSED)) return undefined
        if (!preprocessStyle) throw new DiagnosticError(HAMUR_E4201, { lang, preprocessed: PREPROCESSED[lang]! })
        const line = lines(source.slice(0, at)) + 1
        const css = await preprocessStyle({ lang, code: content, file: path })
        blocks.push({ line, before: lines(content), after: lines(css.code) })
        return { code: css.code, dependencies: css.dependencies }
      },
    },
    { filename: path },
  )
  return { code: processed.code, original: source, map: processed.map, blocks }
}

function originalLine(blocks: Preprocessed["blocks"], line: number) {
  let shift = 0
  for (const block of blocks.sort((a, b) => a.line - b.line)) {
    const from = block.line + shift
    if (line < from) break
    if (line < from + block.after) return block.line
    shift += block.after - block.before
  }
  return line - shift
}

export function compileSvelte(
  path: string,
  source: string,
  target: "client" | "server",
  hmr = false,
  rootDir?: string,
  svelteAsync = false,
  preprocessed?: Preprocessed,
  dev = false,
) {
  try {
    const result = compile(source, {
      filename: path,
      generate: target,
      css: "external",
      dev,
      hmr,
      ...(preprocessed?.map ? { sourcemap: preprocessed.map } : {}),
      ...(svelteAsync ? { experimental: { async: true } } : {}),
    })
    return { code: result.js.code, css: result.css?.code, map: result.js.map as unknown as RawMap | null }
  } catch (error) {
    throw located(
      svelteAsync ? error : hinted(error),
      path,
      preprocessed?.original ?? source,
      rootDir,
      preprocessed && ((line) => originalLine(preprocessed.blocks, line)),
    )
  }
}

export function compileSvelteModule(
  path: string,
  source: string,
  target: "client" | "server",
  rootDir?: string,
  svelteAsync = false,
  dev = false,
): string {
  const js = path.endsWith(".ts") ? new Bun.Transpiler({ loader: "ts" }).transformSync(source) : source
  try {
    return compileModule(js, {
      filename: path,
      generate: target,
      dev,
      ...(svelteAsync ? { experimental: { async: true } } : {}),
    }).js.code
  } catch (error) {
    throw located(svelteAsync ? error : hinted(error), path, js, rootDir)
  }
}

/** The module's path relative to `rootDir` when it is an app source (not under `node_modules` or the build dir). */
export function appModuleId(rootDir: string, buildDir: string): (path: string) => string | undefined {
  const at = WINDOWS.test(rootDir) ? win32 : posix
  let real = rootDir
  try {
    real = realpathSync(rootDir)
  } catch {}
  const roots = [...new Set([rootDir, real])]
  const build = slashPath(at.relative(rootDir, buildDir))
  const inBuild = (id: string) =>
    build !== "" && !build.startsWith("..") && (id === build || id.startsWith(`${build}/`))
  return (path) => {
    if (NODE_MODULES.test(path)) return undefined
    for (const root of roots) {
      const id = slashPath(at.relative(root, path))
      if (!id.startsWith("..") && !at.isAbsolute(id)) return inBuild(id) ? undefined : id
    }
    return undefined
  }
}

interface Node {
  type: string
  start: number
  end: number
  [key: string]: any
}

/** `$state(…)` or `$state.raw(…)`: the rune a recorded state is created by. */
function stateRune(init: Node | null): string | undefined {
  if (init?.type !== "CallExpression") return undefined
  const { callee } = init
  if (callee.type === "Identifier" && callee.name === "$state") return "$state"
  if (
    callee.type === "MemberExpression" &&
    !callee.computed &&
    callee.object.type === "Identifier" &&
    callee.object.name === "$state" &&
    callee.property.name === "raw"
  )
    return "$state.raw"
  return undefined
}

/**
 * Numbers the recorded states of a component (top-level `$state`/`$state.raw` declarators with an
 * identifier), routes their initial values through the hot runtime and starts the module script with the module's
 * `hotModule` call. Every insertion stays on its line, so line numbers do not move. Returns `source` when it does not parse.
 */
export function hotTransform(source: string, file: string, rootDir: string, runtime = HMR_RUNTIME): string {
  let ast: { instance: Node | null; module: Node | null }
  try {
    ast = parse(withoutStyles(source), { filename: file, modern: true }) as unknown as typeof ast
  } catch {
    return source
  }
  const { instance, module } = ast
  const edits: Array<{ at: number; end?: number; text: string }> = []
  const names: string[] = []
  const signature: string[] = []
  for (const statement of (instance?.content.body ?? []) as Node[]) {
    if (statement.type !== "VariableDeclaration") continue
    for (const declarator of statement.declarations as Node[]) {
      const rune = stateRune(declarator.init)
      if (declarator.id.type !== "Identifier" || !rune) continue
      const args = declarator.init!.arguments as Node[]
      const i = names.length
      names.push(declarator.id.name)
      signature.push(
        `${declarator.id.name}=${rune}(${args.length ? source.slice(args[0]!.start, args.at(-1)!.end) : ""})`,
      )
      if (args.length)
        edits.push({
          at: args[0]!.start,
          end: args[0]!.end,
          text: `__hamurHotI.take(${i}, (${source.slice(args[0]!.start, args[0]!.end)}))`,
        })
      else edits.push({ at: declarator.init!.end - 1, text: `__hamurHotI.take(${i}, undefined)` })
    }
  }
  if (instance) {
    edits.push({ at: instance.content.start, text: "const __hamurHotI = __hamurHotM.enter();" })
    if (names.length)
      edits.push({
        at: (instance.content.body as Node[]).at(-1)!.end,
        text: `;__hamurHotI.read(() => [${names.join(", ")}]);`,
      })
  }
  const dependencies = new Set<string>()
  for (const script of [module, instance])
    for (const statement of (script?.content.body ?? []) as Node[])
      if (
        statement.type === "ImportDeclaration" &&
        statement.importKind !== "type" &&
        !NOT_A_MODULE.test(statement.source.value)
      )
        dependencies.add(statement.source.value)
  const deps = [...dependencies]
  const head = [
    `import { hotModule as __hamurHot } from ${JSON.stringify(runtime)};`,
    ...deps.map((path, index) => `import * as __hamurHotDep${index} from ${JSON.stringify(path)};`),
    `const __hamurHotM = __hamurHot(import.meta.hot ? import.meta.hot.data.hamur : undefined, ${JSON.stringify(slashPath((WINDOWS.test(rootDir) ? win32 : posix).relative(rootDir, file)))}, ${JSON.stringify(signature.join(";"))}, ${JSON.stringify(String(Bun.hash(source)))}, [${deps.map((_, index) => `__hamurHotDep${index}`).join(", ")}]);`,
    `if (import.meta.hot) import.meta.hot.data.hamur = __hamurHotM;`,
  ].join(" ")
  if (module) edits.push({ at: module.content.start, text: head })
  else {
    const lang =
      instance && /\slang\s*=\s*["']ts["']/.test(source.slice(instance.start, instance.content.start))
        ? ` lang="ts"`
        : ""
    edits.push({ at: instance?.start ?? 0, text: `<script module${lang}>${head}</script>` })
  }
  let out = source
  for (const { at, end = at, text } of edits.sort((a, b) => b.at - a.at))
    out = `${out.slice(0, at)}${text}${out.slice(end)}`
  return out
}

/** Records the compiled component in the hot runtime, so `Nest.svelte` keeps rendering its first version. */
export function hotTail(code: string): string {
  const names = [...code.matchAll(DEFAULT_EXPORT)]
  return names.length === 1 ? `${code}\n__hamurHotM.component(${names[0]![1]});` : code
}

/** Bun 1.4.4 does not link a CSS import a self-accepting module gains or loses in an update, so the document loads again then; one line keeps the map shift at 1. */
export function styleGuard(styled: boolean): string {
  return `if (import.meta.hot) { const was = import.meta.hot.data.hamurStyled; import.meta.hot.data.hamurStyled = ${styled}; if (was !== undefined && was !== ${styled}) location.reload(); }`
}

function sameFile(a: string, b: string): boolean {
  try {
    return realpathSync(a) === realpathSync(b)
  } catch {
    return false
  }
}

export function svelteEsmEnv(): AdapterTransform {
  return {
    name: "hamur-svelte-esm-env",
    filter: { id: /[\\/]node_modules[\\/]svelte[\\/]src[\\/].*\.js$/ },
    transform(code) {
      const folded = foldEsmEnv(code)
      return folded === code ? undefined : folded
    },
  }
}

export interface ComponentInput {
  path: string
  source: string
  target: "client" | "server"
  rootDir: string
  svelteAsync: boolean
  preprocessed?: Preprocessed
  written?: string
  dev?: boolean
  hmr?: boolean
  transformed?: boolean
  styleMarks?: boolean
}

/** Finish the inline map beside the compiler so no compiler objects cross the worker boundary. */
export function compileComponent(input: ComponentInput) {
  const {
    path,
    source,
    target,
    rootDir,
    svelteAsync,
    preprocessed,
    written = source,
    dev,
    hmr,
    transformed,
    styleMarks,
  } = input
  const compiled = compileSvelte(
    path,
    preprocessed?.code ?? source,
    target,
    hmr,
    rootDir,
    svelteAsync,
    preprocessed,
    dev,
  )
  const code = transformed ? hotTail(compiled.code) : compiled.code
  const css = target === "client" || styleMarks ? compiled.css : undefined
  const head = [
    css ? `import ${JSON.stringify(`${STYLE_NS}:${path}.css`)};` : "",
    transformed ? styleGuard(!!css) : "",
  ].join("")
  const body = withInlineMap(code, compiled.map, path, written, head ? 1 : 0)
  return { contents: head ? `${head}\n${body}` : body, css }
}

export function sveltePlugin(ctx: AdapterBuildContext): BunPlugin {
  const { target, dev, hmr, svelteAsync = false } = ctx
  const cache = dev && target === "server" && !ctx.styleMarks ? devServerComponents(ctx) : undefined
  const isAwait = (path: string) => path === AWAIT || (svelteAsync && sameFile(path, AWAIT))
  const styles = new Map<string, string>()
  const appModule = hmr && target === "client" ? appModuleId(ctx.rootDir, ctx.buildDir) : () => undefined
  const locatable = dev ? appModuleId(ctx.rootDir, ctx.buildDir) : () => undefined
  return {
    name: `hamur-svelte-${target}`,
    setup(build) {
      const compileFile = createCompiler(build, ctx, new URL("./compile-worker.ts", import.meta.url), compileComponent)
      build.onLoad({ filter: /\.svelte$/, namespace: "file" }, async ({ path }) => {
        const written = await Bun.file(isAwait(path) && svelteAsync ? AWAIT_ASYNC : path).text()
        const file = locatable(path)
        const entry = cache?.lookup(path, written, JSON.stringify(["svelte", file, hmr, svelteAsync, ctx.rootDir]))
        if (entry?.output) return entry.output
        const marked = titleToHead(
          dev ? (file === undefined ? written : locateRootElement(written, file)) : dropDevOnlyMarkup(written),
        )
        const id = appModule(path)
        const hot = id === undefined ? marked : hotTransform(marked, join(ctx.rootDir, id), ctx.rootDir)
        const preprocessed = await preprocessStyles(hot, path, ctx.preprocessStyle)
        let compiled: ReturnType<typeof compileComponent>
        try {
          compiled = await compileFile({
            path,
            source: hot,
            target,
            hmr,
            rootDir: ctx.rootDir,
            svelteAsync,
            preprocessed,
            dev,
            written: hot === written ? undefined : written,
            transformed: hot !== marked,
            styleMarks: ctx.styleMarks,
          })
        } catch (error) {
          // the inserted imports and hot calls move columns, so the place is taken from the file as written
          if (hot !== written) {
            const plain = await preprocessStyles(written, path, ctx.preprocessStyle)
            compileSvelte(path, plain?.code ?? written, target, hmr, ctx.rootDir, svelteAsync, plain, dev)
          }
          throw error
        }
        if (compiled.css && !ctx.styleMarks) styles.set(`${path}.css`, compiled.css)
        const output = { contents: compiled.contents, loader: "js" as const }
        if (entry && !preprocessed && !/\bsrc\s*=/i.test(written)) entry.save(output)
        return output
      })

      build.onLoad({ filter: /\.svelte\.(ts|js)$/, namespace: "file" }, async ({ path }) => ({
        contents: compileSvelteModule(path, await Bun.file(path).text(), target, ctx.rootDir, svelteAsync, dev),
        loader: "js",
      }))

      build.onResolve({ filter: new RegExp(`^${STYLE_NS}:`) }, ({ path }) => ({
        path: path.slice(STYLE_NS.length + 1),
        namespace: STYLE_NS,
      }))
      build.onLoad({ filter: /.*/, namespace: STYLE_NS }, async ({ path }) => {
        if (ctx.styleMarks) return { contents: styleMark(`${STYLE_NS}:${path}`), loader: "css" }
        const first = styles.get(path)
        if (first !== undefined && !hmr) {
          styles.delete(path)
          return { contents: first, loader: "css" }
        }
        // in dev every load may be the stamp's after a Sass partial changed, so the block is compiled again
        const file = path.slice(0, -".css".length)
        const written = await Bun.file(file).text()
        const preprocessed = await preprocessStyles(written, file, ctx.preprocessStyle)
        return {
          contents:
            compileSvelte(
              file,
              preprocessed?.code ?? written,
              "client",
              hmr,
              ctx.rootDir,
              svelteAsync,
              preprocessed,
              dev,
            ).css ?? "",
          loader: "css",
        }
      })
    },
  }
}

/** In `hamur dev` the client runtime imports `runtime/hydration-dev.ts` first, which feeds the hydration mismatch report; a build adds nothing. */
export function svelteHydrationPlugin(): AdapterTransform {
  return {
    name: "hamur-svelte-hydration",
    filter: { id: new RegExp(`^${CLIENT_RUNTIME.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`) },
    transform: (code) => `import ${JSON.stringify(HYDRATION_DEV)}; ${code}`,
  }
}
