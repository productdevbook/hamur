import { existsSync, realpathSync } from "node:fs"
import { isAbsolute, join, resolve, sep } from "node:path"
import { pathToFileURL } from "node:url"
import { frame, importFromRoot, lines, missingCompiler, missingCompilerError, shownPath } from "./shared.ts"
import { DiagnosticError, diagnostic } from "hamur/kit"
import { HAMUR_E5408 } from "./diagnostics/HAMUR_E5408.ts"
import { HAMUR_E5410 } from "./diagnostics/HAMUR_E5410.ts"
import { HAMUR_W5411 } from "./diagnostics/HAMUR_W5411.ts"
import { HAMUR_W5412 } from "./diagnostics/HAMUR_W5412.ts"

export const MISSING_POSTCSS = missingCompiler("postcss")
export const NO_PLUGINS = HAMUR_W5411.message
export const notNeeded = (name: string): string => HAMUR_W5412.message.replace("{name}", name)

const CONFIG_FILES = ["postcss.config.js", "postcss.config.mjs", "postcss.config.ts"]
const COVERED = new Set(["autoprefixer", "postcss-nesting", "postcss-preset-env", "postcss-import"])
const STYLE_ID = /^hamur-(?:vue|svelte)-style:/

/** Bun reports a file by its real path (`/private/tmp/…` for `/tmp/…` on macOS), so a directory matches under both spellings. */
function withRealPaths(dirs: string[]): string[] {
  return [
    ...new Set(
      dirs.flatMap((dir) => {
        try {
          return [dir, realpathSync(dir)]
        } catch {
          return [dir]
        }
      }),
    ),
  ]
}

export interface PostcssSetup {
  rootDir: string
  srcDirs: string[]
  /** `cssCompilers.postcss`; `undefined` turns the pass on when `rootDir` has a config file. */
  options: boolean | { config?: string; plugins?: unknown[] } | undefined
  /** Imports a package from the app root, `undefined` when it is not installed. */
  load?: (name: string) => Promise<unknown>
  warn: (message: string) => void
}

interface PostcssApi {
  (plugins: unknown[]): { process(css: string, options: { from: string; map: false }): Promise<{ css: string }> }
}

interface PostcssError {
  name: string
  reason: string
  line?: number
  column?: number
}

const isPostcssError = (error: unknown): error is PostcssError =>
  (error as PostcssError | undefined)?.name === "CssSyntaxError" && typeof (error as PostcssError).reason === "string"

const pluginName = (plugin: unknown): string | undefined => {
  const named = plugin as { postcssPlugin?: unknown; name?: unknown } | null
  const name = named?.postcssPlugin ?? (typeof plugin === "function" ? named?.name : undefined)
  return typeof name === "string" && name ? name : undefined
}

/** The config file the pass reads: `cssCompilers.postcss.config`, else the first `postcss.config.{js,mjs,ts}` of `rootDir`. */
export function configFile(rootDir: string, options: PostcssSetup["options"]): string | undefined {
  if (options === false) return undefined
  if (typeof options === "object" && options.config !== undefined) return resolve(rootDir, options.config)
  return CONFIG_FILES.map((name) => join(rootDir, name)).find(existsSync)
}

/** PostCSS through the app's own `postcss`, loaded on the first style. */
export function createPostcss({
  rootDir,
  srcDirs,
  options,
  load = (name) => importFromRoot(name, rootDir),
  warn,
}: PostcssSetup) {
  const config = configFile(rootDir, options)
  const given = typeof options === "object" ? options.plugins : undefined
  const on = options !== false && (options !== undefined || config !== undefined)
  const seen = withRealPaths(srcDirs)
  if (on && config && !given && !existsSync(config))
    throw new DiagnosticError(HAMUR_E5408, {}, { at: shownPath(rootDir, config) })
  if (on && (config || given?.length)) {
    try {
      Bun.resolveSync("postcss", rootDir)
    } catch {
      throw missingCompilerError('"postcss"', config && !given ? { at: shownPath(rootDir, config) } : undefined)
    }
  }

  let ready: Promise<{ run: PostcssApi; plugins: unknown[] } | undefined> | undefined
  const pluginsOf = async (): Promise<unknown[]> => {
    if (given) return given
    if (!config) return []
    const exported = ((await import(pathToFileURL(config).href)) as { default?: unknown }).default
    const resolved =
      typeof exported === "function"
        ? await (exported as (context: object) => unknown)({ env: process.env.NODE_ENV ?? "development" })
        : exported
    const plugins = (resolved as { plugins?: unknown } | null | undefined)?.plugins
    if (Array.isArray(plugins)) return plugins
    if (!plugins || typeof plugins !== "object") return []
    const list: unknown[] = []
    for (const [name, settings] of Object.entries(plugins)) {
      if (settings === false) continue
      const loaded = (await load(name)) as { default?: unknown } | undefined
      if (!loaded)
        throw new DiagnosticError(
          HAMUR_E5410,
          { name },
          {
            at: shownPath(rootDir, config),
          },
        )
      const factory = (loaded.default ?? loaded) as (settings: unknown) => unknown
      list.push(typeof factory === "function" ? factory(settings === true ? undefined : settings) : factory)
    }
    return list
  }
  const prepare = () =>
    (ready ??= (async () => {
      const plugins = await pluginsOf()
      if (!plugins.length) {
        warn(diagnostic(HAMUR_W5411, {}))
        return undefined
      }
      for (const name of new Set(plugins.map(pluginName)))
        if (name && COVERED.has(name)) warn(diagnostic(HAMUR_W5412, { name }))
      const loaded = (await load("postcss")) as { default?: PostcssApi } | undefined
      if (!loaded?.default) throw missingCompilerError('"postcss"')
      return { run: loaded.default, plugins }
    })())

  return {
    on,
    config: given ? undefined : config,
    /** Whether the pass runs on the module `id`: an app or layer source file, not a dependency. */
    sees(id: string): boolean {
      const path = id.replace(STYLE_ID, "")
      if (!isAbsolute(path) || path.includes(`${sep}node_modules${sep}`) || path.includes("/node_modules/"))
        return false
      return seen.some((dir) => path.startsWith(dir.endsWith(sep) ? dir : dir + sep))
    },
    /** `undefined` when the app has no plugins to run. */
    async process(code: string, id: string): Promise<string | undefined> {
      const setup = await prepare()
      if (!setup) return undefined
      const file = id.replace(STYLE_ID, "")
      try {
        return (await setup.run(setup.plugins).process(code, { from: file, map: false })).css
      } catch (error) {
        if (!isPostcssError(error) || error.line === undefined) throw error
        const column = error.column ?? 1
        throw new Error(
          frame(shownPath(rootDir, file), error.line, column, error.reason, lines(code)[error.line - 1]),
          { cause: error },
        )
      }
    },
  }
}

export type PostcssPass = ReturnType<typeof createPostcss>
