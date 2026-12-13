import type { BunPlugin } from "bun"
import { compileScript, compileStyleAsync, compileTemplate, parse, type SFCStyleBlock } from "vue/compiler-sfc"
import { readFile } from "node:fs/promises"
import { realpathSync } from "node:fs"
import { dirname, extname, join, relative, resolve } from "node:path"
import type { AdapterBuildContext, AdapterTransform } from "hamur/adapter"
import { DiagnosticError, diagnostic } from "hamur/kit"
import { mergeMappings, type MapPiece } from "hamur/adapter/dev"

const STYLE_NAMESPACE = "hamur-vue-style"
const HASH_NAMESPACE = "hamur-vue-hash"

/**
 * SFC hot hashes. Every version of the module shares one class-map object, so the registered component sees a new map;
 * a block turned `scoped` reloads, since Vue patches an existing element without adding its scope attribute; a block added or
 * removed loads the document again, since Bun 1.4.4 does not link a CSS import added to a self-accepting module.
 * One update can hold the component and a module it imports. Bun runs the component first, so what it imports is compared
 * once the update is done. Bun can also run the same compile again in an update that changed nothing it imports, so that
 * comparison alone decides whether such a run reloads, unless the component imports a module that cannot be compared: given
 * `compileId`, every run of the same compile reloads.
 */
function hmrFooter(
  id: string,
  hashes: { script: string; template: string; cssModules: string },
  styleCount: number,
  compileId: string | undefined,
): string {
  const compile = compileId === undefined ? undefined : JSON.stringify(compileId)
  const hmrId = JSON.stringify(id)
  const script = JSON.stringify(hashes.script)
  const template = JSON.stringify(hashes.template)
  const cssModules = JSON.stringify(hashes.cssModules)
  return `
_sfc_main.__hmrId = ${hmrId};
_sfc_main.__scriptHash = ${script};
_sfc_main.__templateHash = ${template};
_sfc_main.__cssModulesHash = ${cssModules};
_sfc_main.__styleCount = ${styleCount};${compile === undefined ? "" : `\n_sfc_main.__compileId = ${compile};`}
globalThis.__VUE_HMR_RUNTIME__?.createRecord(${hmrId}, _sfc_main);
import.meta.hot.accept((mod) => {
  const hmr = globalThis.__VUE_HMR_RUNTIME__;
  if (!mod || !hmr) return;
  const next = mod.default;
  if (next.__styleCount !== ${styleCount}) return location.reload();
  const maps = _sfc_main.__cssModules;
  for (const name of Object.keys(maps)) delete maps[name];
  next.__cssModules = Object.assign(maps, next.__cssModules);
  if (${compile === undefined ? "" : `next.__compileId === ${compile} || `}next.__scriptHash !== ${script} || (next.__scopeId && !_sfc_main.__scopeId)) hmr.reload(${hmrId}, next);
  else {
    if (next.__templateHash !== ${template} || next.__cssModulesHash !== ${cssModules}) hmr.rerender(${hmrId}, next.render);
    const before = _sfc_main.__dependencies();
    setTimeout(() => {
      if (next.__dependencies().some((module, index) => module !== before[index])) hmr.reload(${hmrId}, next);
    });
  }
});`
}

/** Imports that update on their own or hold no code: other components, Hamur's virtual modules, styles, assets and data. */
const NOT_A_MODULE =
  /^#hamur\/|\.(?:vue|css|scss|sass|less|styl|svg|png|jpe?g|gif|webp|avif|ico|json|txt|md|wasm|html)(?:\?.*)?$|\?/i

/**
 * `__dependencies` gives what changes with the app modules the script imports. A relative import gives its namespace: a new one
 * means that module ran again. Bun runs an import that a plugin's `onResolve` matched again on every update, as it does each `#`
 * import, and can run the component again without compiling it, so any other import that resolves to an app file gives the
 * hash of that file, read when the update runs by a module of `HASH_NAMESPACE`. A package or a plugin's virtual module gives
 * nothing. `untracked`: an import neither a relative path nor Bun resolves, such as an alias only another plugin's resolver
 * knows, so no value changes with it.
 */
function dependencyLines(
  script: string,
  loader: "ts" | "js",
  file: string,
  appModule: (path: string) => string | undefined,
): { text: string; untracked: boolean } {
  const paths = new Bun.Transpiler({ loader })
    .scanImports(script)
    .filter(({ kind, path }) => kind === "import-statement" && !NOT_A_MODULE.test(path))
    .map(({ path }) => path)
  const imports: string[] = []
  let untracked = false
  for (const path of new Set(paths)) {
    const name = `__hamurDep${imports.length}`
    if (/^[./]/.test(path)) {
      imports.push(`import * as ${name} from ${JSON.stringify(path)};`)
      continue
    }
    const target = resolved(path, file)
    if (target === undefined) untracked ||= !VIRTUAL.test(path)
    else if (appModule(target) !== undefined)
      imports.push(`import { hash as ${name} } from ${JSON.stringify(`${HASH_NAMESPACE}:${target}`)};`)
  }
  const values = imports.map((_, index) => `__hamurDep${index}`)
  const text = [...imports, `_sfc_main.__dependencies = () => [${values.join(", ")}];`].join("\n")
  return { text, untracked }
}

/** A specifier with a scheme, such as `virtual:made`: a plugin's virtual module, not a file of the app. */
const VIRTUAL = /^[a-z][a-z\d+.-]*:/i

function resolved(specifier: string, importer: string): string | undefined {
  try {
    return Bun.resolveSync(specifier, dirname(importer))
  } catch {
    return undefined
  }
}

async function fileHash(path: string): Promise<string> {
  try {
    return Bun.hash(await Bun.file(path).text()).toString(16)
  } catch {
    return ""
  }
}

const PREPROCESSED: Record<string, string> = {
  scss: "sass",
  sass: "sass",
  less: "less",
  styl: "stylus",
  stylus: "stylus",
}
const PLAIN_LANGS = ["css", "postcss"]
const SUPPORTED_LANGS = "css, postcss, scss, sass, less, styl, stylus"

const langOf = (style: SFCStyleBlock): string =>
  style.lang ?? (style.src ? extname(style.src).slice(1) || "css" : "css")

function resolveSrc(src: string, dir: string): string {
  try {
    return Bun.resolveSync(src, dir)
  } catch {
    return resolve(dir, src)
  }
}

const scopeIdOf = (path: string) => `data-v-${Bun.hash(path).toString(16).slice(0, 8)}`
const moduleIdOf = (path: string, index: number) => Bun.hash(`${path}?${index}`).toString(36).slice(0, 6)

const SESSION = Date.now().toString(36)
let compiles = 0

interface TemplateNode {
  type: number
  tag?: string
  tagType?: number
  content?: unknown
  props?: Array<{ type: number; name?: string; arg?: unknown; nameLoc?: unknown; value?: unknown; loc?: unknown }>
  children?: unknown[]
  loc?: { start: { line: number; column: number } }
}

const ROOT = 0
const ELEMENT = 1
const TEXT = 2
const ATTRIBUTE = 6
const DIRECTIVE = 7
const PLAIN_ELEMENT = 0
const LOCATOR_ATTRIBUTE = "data-hamur-src"

/** The module's path relative to `rootDir` when it is an app source (not under `node_modules` or the build dir). */
export function appModuleId(rootDir: string, buildDir: string): (path: string) => string | undefined {
  let real = rootDir
  try {
    real = realpathSync(rootDir)
  } catch {}
  const roots = [...new Set([rootDir, real])]
  const build = relative(rootDir, buildDir)
  const inBuild = (id: string) =>
    build !== "" && !build.startsWith("..") && (id === build || id.startsWith(`${build}/`))
  return (path) => {
    if (path.includes("/node_modules/")) return undefined
    for (const root of roots) {
      const id = relative(root, path)
      if (!id.startsWith("..") && !id.startsWith("/")) return inBuild(id) ? undefined : id
    }
    return undefined
  }
}

/**
 * The source locator, dev only: a node transform that gives the template's single root element, when it is a plain
 * HTML element, `data-hamur-src="<file>:<line>:<column>"`; `origin` is where the template's content starts in the file.
 */
export function locateRootElement(
  file: string,
  origin: { line: number; column: number },
): (node: TemplateNode, context: { parent: TemplateNode | null }) => void {
  return (node, { parent }) => {
    if (node.type !== ELEMENT || node.tagType !== PLAIN_ELEMENT || !node.loc || parent?.type !== ROOT) return
    const significant = (parent.children ?? []).filter((child) => {
      const { type, content } = child as TemplateNode
      return type === TEXT ? String(content).trim() !== "" : type === ELEMENT || type === 5
    })
    if (significant.length !== 1 || significant[0] !== node) return
    const { line, column } = node.loc.start
    const at = `${file}:${origin.line + line - 1}:${line === 1 ? origin.column + column - 1 : column}`
    const loc = node.loc
    ;(node.props ??= []).push({
      type: ATTRIBUTE,
      name: LOCATOR_ATTRIBUTE,
      nameLoc: loc,
      value: { type: TEXT, content: at, loc },
      loc,
    })
  }
}

/** The tags under which a script imports `DevOnly` from this adapter, as written and in kebab-case. */
export function devOnlyTags(script: string): Set<string> {
  const tags = new Set<string>()
  for (const found of script.matchAll(/import\s*\{([^}]*)\}\s*from\s*["']@hamur\/adapter-vue["']/g)) {
    for (const part of found[1]!.split(",")) {
      const [imported, local = imported] = part
        .trim()
        .split(/\s+as\s+/)
        .map((name) => name.trim())
      if (imported !== "DevOnly" || !local) continue
      tags.add(local)
      tags.add(local.replace(/\B([A-Z])/g, "-$1").toLowerCase())
    }
  }
  return tags
}

const isFallbackSlot = (child: unknown): boolean => {
  const node = child as TemplateNode
  return (
    node.type === ELEMENT &&
    node.tag === "template" &&
    (node.props ?? []).some(
      (prop) =>
        prop.type === DIRECTIVE &&
        prop.name === "slot" &&
        (prop.arg as { content?: string } | undefined)?.content === "fallback",
    )
  )
}

/** Production: a node transform that keeps only the `#fallback` slot among the children of a `DevOnly` element. */
export function dropDevOnlyChildren(tags: ReadonlySet<string>): (node: TemplateNode) => void {
  return (node) => {
    if (node.type !== ELEMENT || !node.tag || !tags.has(node.tag) || !node.children) return
    node.children = node.children.filter(isFallbackSlot)
  }
}

/** `__VUE_PROD_DEVTOOLS__` is true in `hamur dev` and false in a build. */
const featureFlags = (dev: boolean) => ({
  __VUE_OPTIONS_API__: "true",
  __VUE_PROD_DEVTOOLS__: String(dev),
  __VUE_PROD_HYDRATION_MISMATCH_DETAILS__: "false",
})

/** Bun.serve's dev bundler ignores `define` changed in a plugin, so the flags are replaced in Vue's own modules. */
export function vueFeatureFlags(): AdapterTransform {
  return {
    name: "hamur-vue-feature-flags",
    filter: { id: /[\\/]node_modules[\\/](?:vue|@vue[\\/][^\\/]+)[\\/]dist[\\/][^\\/]*esm-bundler\.js$/ },
    transform(code) {
      let contents = code
      for (const [flag, value] of Object.entries(featureFlags(true))) contents = contents.replaceAll(flag, value)
      return contents === code ? undefined : contents
    },
  }
}

export function vuePlugin(ctx: AdapterBuildContext): BunPlugin {
  const blocks = new Map<string, { style: SFCStyleBlock; scopeId: string; moduleId: string; first?: string }>()
  const ssr = ctx.target === "server"
  const appModule = ctx.dev ? appModuleId(ctx.rootDir, ctx.buildDir) : () => undefined
  return {
    name: `hamur-vue-${ctx.target}`,
    setup(build) {
      build.config.define = { ...featureFlags(ctx.dev), ...build.config.define }

      if (ssr) {
        const runtime = Bun.resolveSync("vue/dist/vue.runtime.esm-bundler.js", ctx.rootDir)
        const serverRenderer = Bun.resolveSync("@vue/server-renderer/dist/server-renderer.esm-bundler.js", runtime)
        build.onResolve({ filter: /^vue$/ }, () => ({ path: runtime }))
        build.onResolve({ filter: /^vue\/server-renderer$/ }, () => ({ path: serverRenderer }))
      }

      build.onLoad({ filter: /\.vue$/, namespace: "file" }, async ({ path }) => {
        const source = await Bun.file(path).text()
        const { descriptor, errors } = parse(source, { filename: path })
        if (errors.length > 0) throw errors[0]

        const scopeId = scopeIdOf(path)
        const id = scopeId.slice("data-v-".length)
        const scoped = descriptor.styles.some((style) => style.scoped)

        const script =
          descriptor.script || descriptor.scriptSetup
            ? compileScript(descriptor, { id, isProd: !ctx.dev, genDefaultAs: "_sfc_main", sourceMap: true })
            : { content: "const _sfc_main = {};", bindings: undefined, lang: undefined, map: undefined }
        const parts: Array<{ text: string; map?: MapPiece["map"]; sourceLine?: number; sourceColumn?: number }> = [
          { text: script.content, map: script.map },
        ]
        const loader = script.lang === "ts" || script.lang === "tsx" ? "ts" : "js"
        const hot = ctx.hmr && !ssr
        let templateCode = ""

        if (descriptor.template) {
          const devOnly = ctx.dev
            ? new Set<string>()
            : devOnlyTags(`${descriptor.scriptSetup?.content ?? ""}\n${descriptor.script?.content ?? ""}`)
          const located = appModule(path)
          const nodeTransforms = [
            ...(devOnly.size ? [dropDevOnlyChildren(devOnly)] : []),
            ...(located === undefined ? [] : [locateRootElement(located, descriptor.template.loc.start)]),
          ]
          const template = compileTemplate({
            source: descriptor.template.content,
            filename: path,
            id: scopeId,
            scoped,
            ssr,
            ssrCssVars: descriptor.cssVars,
            compilerOptions: {
              scopeId: scoped ? scopeId : undefined,
              bindingMetadata: script.bindings,
              sourceMap: true,
              ...(nodeTransforms.length ? { nodeTransforms } : {}),
            },
          })
          if (template.errors.length > 0) throw template.errors[0]
          templateCode = template.code
          const renderName = ssr ? "ssrRender" : "render"
          const { start } = descriptor.template.loc
          parts.push(
            { text: template.code, map: template.map, sourceLine: start.line - 1, sourceColumn: start.column - 1 },
            { text: `_sfc_main.${renderName} = ${renderName};` },
          )
        }
        if (scoped) parts.push({ text: `_sfc_main.__scopeId = ${JSON.stringify(scopeId)};` })

        const cssModules: Record<string, Record<string, string>> = {}
        for (const [index, style] of descriptor.styles.entries()) {
          const lang = langOf(style)
          if (!PLAIN_LANGS.includes(lang) && !(lang in PREPROCESSED))
            throw new DiagnosticError("HAMUR_E4101", diagnostic("HAMUR_E4101", { lang, supported: SUPPORTED_LANGS }))
          if (lang in PREPROCESSED && !ctx.preprocessStyle) {
            throw new DiagnosticError(
              "HAMUR_E4102",
              diagnostic("HAMUR_E4102", { lang, preprocessed: PREPROCESSED[lang]! }),
            )
          }
          const block: { style: SFCStyleBlock; scopeId: string; moduleId: string; first?: string } = {
            style,
            scopeId,
            moduleId: moduleIdOf(path, index),
          }
          if (ssr && !style.module) continue
          if (!ssr) parts.unshift({ text: `import ${JSON.stringify(`${STYLE_NAMESPACE}:${path}.${index}.css`)};` })
          if (ctx.dev && !ssr && !style.module) continue
          const css = await compileBlock(path, block)
          if (style.module) cssModules[style.module === true ? "$style" : style.module] = css.modules ?? {}
          if (ssr || ctx.dev) continue
          block.first = css.code
          blocks.set(`${path}.${index}.css`, block)
        }
        if (Object.keys(cssModules).length > 0 || hot)
          parts.push({ text: `_sfc_main.__cssModules = ${JSON.stringify(cssModules)};` })
        if (hot) {
          const hash = (text: string) => Bun.hash(text).toString(16)
          const hashes = {
            script: hash(`${descriptor.script?.content ?? ""}\0${descriptor.scriptSetup?.content ?? ""}`),
            template: hash(templateCode),
            cssModules: hash(JSON.stringify(cssModules)),
          }
          const { text, untracked } = dependencyLines(script.content, loader, path, appModule)
          parts.push({ text })
          parts.push({
            text: hmrFooter(id, hashes, descriptor.styles.length, untracked ? `${SESSION}.${++compiles}` : undefined),
          })
        }

        parts.push({ text: "export default _sfc_main;" })
        const pieces: MapPiece[] = []
        let line = 0
        for (const { text, map, sourceLine, sourceColumn } of parts) {
          if (map) pieces.push({ map, line, sourceLine, sourceColumn })
          line += text.split("\n").length
        }
        let contents = parts.map(({ text }) => text).join("\n")
        if (pieces.length > 0) {
          const inline = {
            version: 3,
            sources: [relative(ctx.rootDir, path).split("\\").join("/")],
            sourcesContent: [source],
            names: [],
            mappings: mergeMappings(pieces),
          }
          contents += `\n//# sourceMappingURL=data:application/json;base64,${Buffer.from(JSON.stringify(inline)).toString("base64")}`
        }
        return { contents, loader }
      })

      build.onResolve({ filter: new RegExp(`^${STYLE_NAMESPACE}:`) }, ({ path }) => ({
        path: path.slice(STYLE_NAMESPACE.length + 1),
        namespace: STYLE_NAMESPACE,
      }))
      if (ctx.hmr && !ssr) {
        build.onResolve({ filter: new RegExp(`^${HASH_NAMESPACE}:`) }, ({ path }) => ({
          path: path.slice(HASH_NAMESPACE.length + 1),
          namespace: HASH_NAMESPACE,
        }))
        build.onLoad({ filter: /.*/, namespace: HASH_NAMESPACE }, async ({ path }) => ({
          contents: `export const hash = ${JSON.stringify(await fileHash(path))};`,
          loader: "js",
        }))
      }
      build.onLoad({ filter: /.*/, namespace: STYLE_NAMESPACE }, async ({ path }) => {
        if (ctx.dev) return { contents: await devBlock(path), loader: "css" }
        const block = blocks.get(path)
        const first = block?.first
        if (block) block.first = undefined
        return {
          contents: first ?? (block ? (await compileBlock(path.replace(/\.\d+\.css$/, ""), block)).code : ""),
          loader: "css",
        }
      })
    },
  }

  /** Dev: the `.vue` is parsed from disk on every load, since this load can run before the `.vue`'s own `onLoad` sees an edit. */
  async function devBlock(path: string): Promise<string> {
    const sfc = path.replace(/\.\d+\.css$/, "")
    const index = Number(path.slice(sfc.length + 1, -".css".length))
    const style = parse(
      await Bun.file(sfc)
        .text()
        .catch(() => ""),
      { filename: sfc },
    ).descriptor.styles[index]
    return style
      ? (await compileBlock(sfc, { style, scopeId: scopeIdOf(sfc), moduleId: moduleIdOf(sfc, index) })).code
      : ""
  }

  async function compileBlock(
    path: string,
    { style, scopeId, moduleId }: { style: SFCStyleBlock; scopeId: string; moduleId: string },
  ) {
    const lang = langOf(style)
    const file = style.src ? resolveSrc(style.src, dirname(path)) : path
    let source = style.content
    if (style.src) {
      source = await readFile(file, "utf8").catch(() => {
        throw new DiagnosticError("HAMUR_E4103", diagnostic("HAMUR_E4103", { style: style.src!, file }))
      })
    }
    if (lang in PREPROCESSED) source = (await ctx.preprocessStyle!({ lang, code: source, file })).code
    const css = await compileStyleAsync({
      source,
      filename: path,
      id: scopeId,
      scoped: style.scoped,
      isProd: !ctx.dev,
      ...(style.module
        ? { modules: true, modulesOptions: { generateScopedName: (name: string) => `_${name}_${moduleId}` } }
        : {}),
    })
    if (css.errors.length > 0) throw css.errors[0]
    return css
  }
}

const CLIENT_RUNTIME = join(import.meta.dir, "runtime/client.ts")
const HYDRATION_DEV = join(import.meta.dir, "runtime/hydration-dev.ts")

/** In `hamur dev` the client runtime imports `runtime/hydration-dev.ts` first, which feeds the hydration mismatch report; a build adds nothing. */
export function vueHydrationPlugin(): AdapterTransform {
  return {
    name: "hamur-vue-hydration",
    filter: { id: new RegExp(`^${CLIENT_RUNTIME.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`) },
    transform: (code) => `import ${JSON.stringify(HYDRATION_DEV)}; ${code}`,
  }
}
