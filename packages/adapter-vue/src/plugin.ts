import type { BunPlugin } from "bun"
import { compileStyleAsync, parse, type SFCStyleBlock } from "vue/compiler-sfc"
import { readFile } from "node:fs/promises"
import { realpathSync } from "node:fs"
import { dirname, extname, join, posix, resolve, win32 } from "node:path"
import { styleMark, type AdapterBuildContext, type AdapterTransform } from "hamur/adapter"
import { DiagnosticError, importPath, slashPath } from "hamur/kit"
import { HAMUR_E4101 } from "./diagnostics/HAMUR_E4101.ts"
import { HAMUR_E4102 } from "./diagnostics/HAMUR_E4102.ts"
import { HAMUR_E4103 } from "./diagnostics/HAMUR_E4103.ts"
import { compileComponent, scopeIdOf, STYLE_NAMESPACE, type ComponentInput } from "./compile.ts"
import { createPool } from "./pool.ts"
import { availableParallelism, totalmem } from "node:os"

export { devOnlyTags, dropDevOnlyChildren, locateRootElement } from "./compile.ts"

/**
 * SFC hot hashes. Every version of the module shares one class-map object, so the registered component sees a new map;
 * a block turned `scoped` reloads, since Vue patches an existing element without adding its scope attribute; a block added or
 * removed loads the document again, since Bun 1.4.4 does not link a CSS import added to a self-accepting module.
 * Bun runs the component again, with the compile it holds, after a module it imports ran again, and also in an update that
 * changed nothing it imports. A namespace import reads the module's latest namespace, so the component keeps the ones it saw
 * when it ran (`__seen`), and those are compared once the update is done, since one update can run the component before a
 * module it imports. A next update can come before that: its component then compares in place of this one (`__replaced`), with
 * what this one was to be compared with (`__before`), or this older component would be shown over it. Given `compileId`, for
 * a component that imports a module that cannot be compared, every run of the same compile reloads.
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
_sfc_main.__seen = _sfc_main.__dependencies();
globalThis.__VUE_HMR_RUNTIME__?.createRecord(${hmrId}, _sfc_main);
import.meta.hot.accept((mod) => {
  const hmr = globalThis.__VUE_HMR_RUNTIME__;
  if (!mod || !hmr) return;
  const next = mod.default;
  if (next.__styleCount !== ${styleCount}) return location.reload();
  const maps = _sfc_main.__cssModules;
  for (const name of Object.keys(maps)) delete maps[name];
  next.__cssModules = Object.assign(maps, next.__cssModules);
  const seen = _sfc_main.__before ?? _sfc_main.__seen;
  _sfc_main.__replaced = true;
  const reload = ${compile === undefined ? "" : `next.__compileId === ${compile} || `}next.__scriptHash !== ${script} || (next.__scopeId && !_sfc_main.__scopeId);
  if (reload) hmr.reload(${hmrId}, next);
  else if (next.__templateHash !== ${template} || next.__cssModulesHash !== ${cssModules}) hmr.rerender(${hmrId}, next.render);
  if (!reload) next.__before = seen;
  setTimeout(() => {
    if (next.__replaced) return;
    delete next.__before;
    next.__seen = next.__dependencies();
    if (!reload && next.__seen.some((module, index) => module !== seen[index])) hmr.reload(${hmrId}, next);
  });
});`
}

/** Imports that update on their own or hold no code: other components, Hamur's virtual modules, styles, assets and data. */
const NOT_A_MODULE =
  /^#hamur\/|\.(?:vue|css|scss|sass|less|styl|svg|png|jpe?g|gif|webp|avif|ico|json|txt|md|wasm|html)(?:\?.*)?$|\?/i

/**
 * `__dependencies` gives the namespaces of the app modules the script imports: a new one means that module ran again. A
 * specifier Bun resolves to a file of the app, such as a `#` import, is read by its relative path, since Bun runs the module of a
 * `#` namespace import again whenever the component runs. A package or a plugin's virtual module gives nothing. `untracked`: an import neither a relative path nor Bun resolves, such as an alias only another plugin's resolver
 * knows.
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
    let specifier = path
    if (!/^[./]/.test(path)) {
      const target = resolved(path, file)
      if (target === undefined) untracked ||= !VIRTUAL.test(path)
      if (target === undefined || appModule(target) === undefined) continue
      specifier = importPath(file, target)
    }
    imports.push(`import * as __hamurDep${imports.length} from ${JSON.stringify(specifier)};`)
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

const moduleIdOf = (path: string, index: number) => Bun.hash(`${path}?${index}`).toString(36).slice(0, 6)

const SESSION = Date.now().toString(36)
let compiles = 0

const WINDOWS = /^[A-Za-z]:[\\/]/
const NODE_MODULES = /[\\/]node_modules[\\/]/

/** The module's path relative to `rootDir` when it is an app source (not under `node_modules` or the build dir, nor on another Windows drive). */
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

interface ServerComponent {
  source: string
  contents: string
  loader: "ts" | "js"
}

// Bound the source and generated text held between the first server bundle and the trim.
const MAX_SERVER_CHARS = 160 * 1024 * 1024

export function vuePlugin(ctx: AdapterBuildContext): BunPlugin {
  const blocks = new Map<string, { style: SFCStyleBlock; scopeId: string; moduleId: string; first?: string }>()
  const ssr = ctx.target === "server"
  const cache = ssr && !ctx.dev && !ctx.styleMarks ? { files: new Map<string, ServerComponent>(), chars: 0 } : undefined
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

      // A setup belongs to one Bun.build. Only the server cache survives into trim.
      const cores = availableParallelism()
      const limit =
        ctx.dev || ctx.styleMarks || cores < 4 || !build.onDispose
          ? 0
          : Math.min(totalmem() <= 8 * 1024 ** 3 ? 2 : 4, Math.floor(cores / 2))
      let misses = 0
      const pool = limit
        ? createPool<ComponentInput, ReturnType<typeof compileComponent>>(
            new URL("./compile-worker.ts", import.meta.url),
            limit,
          )
        : undefined
      if (pool) build.onDispose(pool.dispose)
      build.onLoad({ filter: /\.vue$/, namespace: "file" }, async ({ path }) => {
        const source = await Bun.file(path).text()
        const previous = cache?.files.get(path)
        if (previous?.source === source) return { contents: previous.contents, loader: previous.loader }
        const hot = ctx.hmr && !ssr
        const input = {
          path,
          source,
          ssr,
          hot,
          dev: ctx.dev,
          located: appModule(path),
          imports: !ssr || !!ctx.styleMarks,
        }
        let compiled: ReturnType<typeof compileComponent>
        try {
          compiled = pool && ++misses > 512 ? await pool.run(input) : compileComponent(input)
        } catch (error) {
          if (!(error instanceof Error)) throw error
          const { sfcPosition, sfcText } = error as { sfcPosition?: { line: number; column: number }; sfcText?: string }
          if (!sfcPosition) throw error
          const location = {
            file: path,
            ...sfcPosition,
            lineText: source.split(/\r?\n/)[sfcPosition.line - 1],
            length: 1,
          }
          return { contents: "", loader: "js", errors: [{ text: sfcText ?? error.message, location }] }
        }
        const { code, inline, styles, loader, reusable, deps, hmr } = compiled
        const scopeId = scopeIdOf(path)
        const parts = [code]
        const cssModules: Record<string, Record<string, string>> = {}
        for (const [index, style] of styles.entries()) {
          const lang = langOf(style)
          if (!PLAIN_LANGS.includes(lang) && !(lang in PREPROCESSED))
            throw new DiagnosticError(HAMUR_E4101, { lang, supported: SUPPORTED_LANGS })
          if (lang in PREPROCESSED && !ctx.preprocessStyle) {
            throw new DiagnosticError(HAMUR_E4102, { lang, preprocessed: PREPROCESSED[lang]! })
          }
          const block: { style: SFCStyleBlock; scopeId: string; moduleId: string; first?: string } = {
            style,
            scopeId,
            moduleId: moduleIdOf(path, index),
          }
          if ((ssr || ctx.dev) && !style.module) continue
          const css = await compileBlock(path, block)
          if (style.module) cssModules[style.module === true ? "$style" : style.module] = css.modules ?? {}
          if (ssr || ctx.dev) continue
          block.first = css.code
          blocks.set(`${path}.${index}.css`, block)
        }
        if (Object.keys(cssModules).length > 0 || hot)
          parts.push(`_sfc_main.__cssModules = ${JSON.stringify(cssModules)};`)
        if (hmr) {
          const hashes = { ...hmr.hashes, cssModules: Bun.hash(JSON.stringify(cssModules)).toString(16) }
          const { text, untracked } = dependencyLines(hmr.script, loader, path, appModule)
          parts.push(text, hmrFooter(hmr.id, hashes, styles.length, untracked ? `${SESSION}.${++compiles}` : undefined))
        }
        parts.push("export default _sfc_main;")
        const contents = parts.join("\n") + inline
        // Styles can run a preprocessor or depend on other files. Only reuse self-contained compiles.
        if (
          cache &&
          !previous &&
          reusable &&
          !deps?.length &&
          cache.chars + source.length + contents.length <= MAX_SERVER_CHARS
        ) {
          cache.files.set(path, { source, contents, loader })
          cache.chars += source.length + contents.length
        }
        return { contents, loader }
      })

      build.onResolve({ filter: new RegExp(`^${STYLE_NAMESPACE}:`) }, ({ path }) => ({
        path: path.slice(STYLE_NAMESPACE.length + 1),
        namespace: STYLE_NAMESPACE,
      }))
      build.onLoad({ filter: /.*/, namespace: STYLE_NAMESPACE }, async ({ path }) => {
        if (ctx.styleMarks) return { contents: styleMark(`${STYLE_NAMESPACE}:${path}`), loader: "css" }
        const block = ctx.dev ? undefined : blocks.get(path)
        if (!block) return { contents: await blockOf(path), loader: "css" }
        const first = block.first
        block.first = undefined
        return {
          contents: first ?? (await compileBlock(path.replace(/\.\d+\.css$/, ""), block)).code,
          loader: "css",
        }
      })
    },
  }

  /**
   * The CSS of a block from the `.vue` on disk: on every load in dev, since this load can run before the `.vue`'s own `onLoad` sees an
   * edit, and in a build for a component it loads no code of.
   */
  async function blockOf(path: string): Promise<string> {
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
        throw new DiagnosticError(HAMUR_E4103, { style: style.src!, file })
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
