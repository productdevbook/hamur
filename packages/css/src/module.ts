import { readFile } from "node:fs/promises"
import { extname, isAbsolute, relative, resolve, sep } from "node:path"
import type { BunPlugin } from "bun"
import { addBunPlugin, addTransform, addWatchFile, defineModule, setStylePreprocessor, useLogger } from "hamur/kit"
import { createLess, type LessCompiler } from "./less.ts"
import { createPostcss } from "./postcss.ts"
import { createSass, type SassCompiler } from "./sass.ts"
import { createStylus, type StylusCompiler } from "./stylus.ts"
import type { CssCompilers } from "./types.ts"
import { DiagnosticError } from "hamur/kit"

const COMPILERS = ["sass", "less", "stylus", "postcss"]
const LANGUAGES = ["sass", "less", "stylus"] as const

const shown = (value: unknown): string =>
  typeof value === "function" ? "a function" : (JSON.stringify(value) ?? String(value))
const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)

export function checkOptions(options: CssCompilers): CssCompilers {
  const input = options as Record<string, unknown>
  for (const key of Object.keys(input)) {
    if (!COMPILERS.includes(key))
      throw new DiagnosticError(
        "HAMUR_E5401",
        `cssCompilers.${key} is not a compiler; use sass, less, stylus or postcss`,
      )
  }
  for (const name of LANGUAGES) {
    const given = input[name]
    if (given === undefined) continue
    if (!isObject(given))
      throw new DiagnosticError(
        "HAMUR_E5402",
        `cssCompilers.${name} must be { additionalData?, loadPaths? } (got ${shown(given)})`,
      )
    const { additionalData, loadPaths } = given
    if (additionalData !== undefined && typeof additionalData !== "string" && typeof additionalData !== "function") {
      throw new DiagnosticError(
        "HAMUR_E5403",
        `cssCompilers.${name}.additionalData must be a string or a function (got ${shown(additionalData)})`,
      )
    }
    if (loadPaths !== undefined && (!Array.isArray(loadPaths) || loadPaths.some((path) => typeof path !== "string"))) {
      throw new DiagnosticError(
        "HAMUR_E5404",
        `cssCompilers.${name}.loadPaths must be an array of strings (got ${shown(loadPaths)})`,
      )
    }
  }
  const { postcss } = input
  if (postcss !== undefined && typeof postcss !== "boolean" && !isObject(postcss))
    throw new DiagnosticError(
      "HAMUR_E5405",
      `cssCompilers.postcss must be a boolean or { config?, plugins? } (got ${shown(postcss)})`,
    )
  if (isObject(postcss)) {
    if (postcss.config !== undefined && typeof postcss.config !== "string")
      throw new DiagnosticError(
        "HAMUR_E5406",
        `cssCompilers.postcss.config must be a string (got ${shown(postcss.config)})`,
      )
    if (postcss.plugins !== undefined && !Array.isArray(postcss.plugins))
      throw new DiagnosticError(
        "HAMUR_E5407",
        `cssCompilers.postcss.plugins must be an array (got ${shown(postcss.plugins)})`,
      )
  }
  return options
}

const SCRIPT_IMPORTS = new Set(["import-statement", "dynamic-import", "require-call"])
const LANGUAGE = "s[ac]ss|less|styl"
const MAPPED = new RegExp(`\\.(?:${LANGUAGE})(?:\\.module)?\\.css$`)

/** The dev client path of a style file: Bun's dev HTML bundler links a stylesheet only when its path ends `.css`, and a CSS module only when it ends `.module.css`. */
export const cssPath = (file: string): string =>
  `${file}${new RegExp(`\\.module\\.(?:${LANGUAGE})$`).test(file) ? ".module.css" : ".css"}`
export const stylePath = (path: string): string =>
  new RegExp(`\\.module\\.(?:${LANGUAGE})\\.module\\.css$`).test(path)
    ? path.slice(0, -".module.css".length)
    : MAPPED.test(path)
      ? path.slice(0, -".css".length)
      : path

export interface StyleCompilers {
  sass: SassCompiler
  less: LessCompiler
  stylus: StylusCompiler
}

const compile = (compilers: StyleCompilers, file: string, text: string) => {
  switch (extname(file)) {
    case ".less":
      return compilers.less.compile(file, text)
    case ".styl":
      return compilers.stylus.compile(file, text)
    default:
      return compilers.sass.compile(file, text, file.endsWith(".sass") ? "indented" : "scss")
  }
}

const LOCATED = /^[^\s:][^\n]*?:\d+:\d+: /

/** A dev-mapped load names the real file, as Bun's prefix of the real path does in a production build; a compiler error already names its own. */
export function named(error: unknown, file: string, rootDir: string): unknown {
  if (!(error instanceof Error) || LOCATED.test(error.message)) return error
  const path = relative(rootDir, file)
  const shown = path === "" || path.startsWith("..") || isAbsolute(path) ? file : path.split(sep).join("/")
  return Object.assign(new Error(`${shown}: ${error.message}`), { cause: error })
}

/** An import of a Sass, Less or Stylus file: CSS for Bun's CSS bundler in the client builds and in dev, an empty module on the server, as `.css` is there. */
export function cssPlugin(compilers: StyleCompilers, { rootDir, dev }: { rootDir: string; dev: boolean }): BunPlugin {
  const target = (path: string, resolveDir: string) => {
    try {
      return Bun.resolveSync(path, resolveDir || rootDir)
    } catch {
      return isAbsolute(path) ? path : resolve(resolveDir || rootDir, path)
    }
  }
  return {
    name: "hamur-css",
    setup(build) {
      // A Workers or edge server build has Bun's `browser` target; every Hamur build defines `import.meta.server`.
      const server = build.config?.define?.["import.meta.server"] === "true"
      // A production build keeps the real path, which its errors name.
      if (dev && !server) {
        build.onResolve({ filter: new RegExp(`\\.(?:${LANGUAGE})$`) }, ({ path, resolveDir, kind, namespace }) => {
          if (namespace !== "file" || !SCRIPT_IMPORTS.has(kind)) return undefined
          return { path: cssPath(target(path, resolveDir)), namespace: "file" }
        })
      }
      build.onLoad(
        { filter: new RegExp(`\\.(?:${LANGUAGE})(?:(?:\\.module)?\\.css)?$`), namespace: "file" },
        async ({ path }) => {
          if (server) return { contents: "", loader: "js" }
          const file = stylePath(path)
          try {
            const { code } = await compile(compilers, file, await readFile(file, "utf8"))
            return { contents: code, loader: "css" }
          } catch (error) {
            throw file === path ? error : named(error, file, rootDir)
          }
        },
      )
    },
  }
}

export default defineModule<CssCompilers>({
  meta: { name: "css", configKey: "cssCompilers" },
  setup(input, hamur) {
    const options = checkOptions(input)
    const common = { rootDir: hamur.options.rootDir }
    const compilers = {
      sass: createSass({ ...common, options: options.sass ?? {} }),
      less: createLess({ ...common, options: options.less ?? {} }),
      stylus: createStylus({ ...common, options: options.stylus ?? {} }),
    }
    const postcss = createPostcss({
      rootDir: hamur.options.rootDir,
      srcDirs: [hamur.options.srcDir, ...hamur.options.layers.map((layer) => layer.srcDir)],
      options: options.postcss,
      warn: (message) => useLogger("hamur").warn(message),
    })
    if (postcss.on) {
      if (postcss.config) addWatchFile(postcss.config)
      addTransform({
        name: "@hamur/css:postcss",
        filter: { id: /\.(css|scss|sass|less|styl)$|^hamur-(vue|svelte)-style:/ },
        target: "client",
        enforce: "pre",
        async transform(code, { id, loader }) {
          if (loader !== "css" || !postcss.sees(id)) return undefined
          return postcss.process(code, id)
        },
      })
    }
    addBunPlugin(cssPlugin(compilers, { ...common, dev: hamur.options.dev }), { client: true, server: true })
    setStylePreprocessor(async ({ lang, code, file }) => {
      if (lang === "scss" || lang === "sass")
        return compilers.sass.compile(file, code, lang === "sass" ? "indented" : "scss")
      if (lang === "less") return compilers.less.compile(file, code)
      if (lang === "styl" || lang === "stylus") return compilers.stylus.compile(file, code)
      throw new Error(`@hamur/css compiles scss, sass, less, styl and stylus style blocks (got lang "${lang}")`)
    })
  },
})
