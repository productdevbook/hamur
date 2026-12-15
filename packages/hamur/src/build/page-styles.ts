import { isAbsolute, relative } from "node:path"
import { diagnostic, DiagnosticError } from "../shared/diagnostics/index.ts"
import { slashPath } from "../shared/slash-path.ts"
import { markedStyles, styleMark } from "../shared/style-mark.ts"
import { kitState } from "../kit/context.ts"
import { serverTargetOf } from "../presets/index.ts"
import { assetPlugin, devAssetUrl } from "./assets.ts"
import type { HamurContext } from "./context.ts"
import { cssModulesPlugin } from "./css-modules.ts"
import { resetIslandOnly } from "./island-only.ts"
import { metafilePath, realPath, realPathOf } from "./paths.ts"
import { generatedPages, pageComponentFile, setPageStyles } from "./server-only-pages.ts"
import { completeServerConfig, serverConditions, serverPlugins } from "./server.ts"
import { defines, runBuild } from "./shared.ts"
import { virtualId, VIRTUAL_NAMESPACE } from "./vfs.ts"

/** Loads a style mark in place of each stylesheet; a style language's file only when a preprocessor compiles it, else the preprocessor guard refuses it. */
function styleMarksPlugin(hamur: HamurContext): Bun.BunPlugin {
  return {
    name: "hamur-style-marks",
    setup(build) {
      const filter = kitState(hamur).stylePreprocessor ? /\.(?:css|s[ac]ss|less|styl)$/ : /\.css$/
      build.onLoad({ filter, namespace: "file" }, ({ path }) => ({
        contents: styleMark(virtualId(path) ?? path),
        loader: "css",
      }))
    },
  }
}

const outputKey = (path: string) => path.replace(/^\.\//, "")

/** The server build's config as `hamur build` has it, every hook on `build:server:config` run, with `styles` for its stylesheets. */
async function productionConfig(
  hamur: HamurContext,
  entrypoints: string[],
  styles: Bun.BunPlugin[],
): Promise<Bun.BuildConfig> {
  const { options, adapter } = hamur
  const target = serverTargetOf(options)
  const conditions = serverConditions(hamur, target)
  const assetUrl = async (file: string) => devAssetUrl(hamur, file)
  const config: Bun.BuildConfig = {
    entrypoints: [...entrypoints],
    root: options.rootDir,
    target,
    format: "esm",
    ...(conditions.length ? { conditions } : {}),
    define: defines(hamur, "server"),
    plugins: serverPlugins(hamur, assetUrl, assetPlugin(hamur, "hamur-assets", assetUrl), styles, true),
    external: options.build.external,
  }
  if (adapter.jsx) config.jsx = adapter.jsx
  await completeServerConfig(hamur, config)
  return config
}

/** The config of the server's module graph from `entrypoints`, given the plugins that answer its stylesheets. */
export type ServerGraph = (
  hamur: HamurContext,
  entrypoints: string[],
  styles: Bun.BunPlugin[],
) => Bun.BuildConfig | Promise<Bun.BuildConfig>

interface PageStyles {
  styles: Map<string, string[]>
  /** The real path of each file the build read. */
  inputs: Set<string>
}

const MARK_RULE = /(?:#hamur-style-[0-9a-f]+\s*,?\s*)+\{[^}]*\}/g
/** A save of one cannot change a list; a CSS module's `composes … from` can. */
const PLAIN_STYLE = /(?<!\.module)\.(?:css|s[ac]ss|less|styl)$/
const COMMENT = /\/\*[\s\S]*?\*\//g

/** The stylesheet of `bundle` that is no style mark, as its importer writes it. */
function unmarkedStyle({ inputs, outputs }: Bun.BuildMetafile, bundle: string, ids: string[]): string {
  const marked = new Set(ids.map((id) => (isAbsolute(id) ? realPathOf(id) : id)))
  const unmarked = (input: string) =>
    !marked.has(input.replace(`${VIRTUAL_NAMESPACE}:`, "")) && !marked.has(realPathOf(metafilePath(input)))
  const own = Object.entries(outputs).find(([path]) => outputKey(path) === bundle)?.[1].inputs ?? {}
  const styles = Object.keys(inputs).filter((input) => inputs[input]!.format === "css")
  const found = [...Object.keys(own), ...styles].find(unmarked) ?? bundle
  for (const { imports } of Object.values(inputs))
    for (const { path, original } of imports) if (path === found && original !== undefined) return original
  return found
}

async function readPageStyles(hamur: HamurContext, files: string[], graph: ServerGraph): Promise<PageStyles> {
  const styles = new Map<string, string[]>()
  const entrypoints = [...new Set(files)]
  resetIslandOnly(hamur)
  const config = await graph(hamur, entrypoints, [
    cssModulesPlugin(hamur, "server", { marks: true }),
    styleMarksPlugin(hamur),
  ])
  const output = await runBuild(
    {
      ...config,
      entrypoints,
      outdir: undefined,
      banner: undefined,
      footer: undefined,
      splitting: true,
      minify: false,
      sourcemap: "none",
      metafile: true,
      naming: { entry: "[dir]/[name]-[hash].[ext]", chunk: "chunks/[name]-[hash].[ext]", asset: "[name]-[hash].[ext]" },
    },
    "server",
    hamur,
    "client/page-styles",
  )

  const metafile = output.metafile!
  const artifacts = new Map(output.outputs.map((artifact) => [outputKey(artifact.path), artifact]))
  const bundles = new Map<string, string | undefined>()
  for (const [path, { entryPoint, cssBundle }] of Object.entries(metafile.outputs))
    if (entryPoint !== undefined && !path.endsWith(".css"))
      bundles.set(realPath(metafilePath(entryPoint)), cssBundle && outputKey(cssBundle))
  for (const file of entrypoints) {
    const entry = realPath(file)
    if (!bundles.has(entry)) throw new Error(`The build of the page stylesheets produced no output for ${file}.`)
    const bundle = bundles.get(entry)
    const css = bundle === undefined ? "" : await artifacts.get(bundle)!.text()
    const ids = markedStyles(css)
    if (css.replace(COMMENT, "").replace(MARK_RULE, "").trim())
      throw new DiagnosticError(
        "HAMUR_E1477",
        diagnostic("HAMUR_E1477", {
          file: slashPath(relative(hamur.options.rootDir, file)),
          style: unmarkedStyle(metafile, bundle!, ids),
        }),
      )
    styles.set(file, ids)
  }
  return { styles, inputs: new Set(Object.keys(metafile.inputs).map((input) => realPath(metafilePath(input)))) }
}

/**
 * The stylesheets the server's module graph of each of `files` reaches, as import specifiers in cascade order: a build of the
 * server's graph whose stylesheets are style marks, which Bun bundles in the order of a client build. Nothing is written.
 */
export async function pageStyles(
  hamur: HamurContext,
  files: string[],
  graph: ServerGraph = productionConfig,
): Promise<Map<string, string[]>> {
  return files.length ? (await readPageStyles(hamur, files, graph)).styles : new Map()
}

/** Lists the stylesheets of each page whose client module stands for the page file, so `pageComponentFile` can import them; no build runs without such a page. */
export async function preparePageStyles(hamur: HamurContext): Promise<void> {
  setPageStyles(
    hamur,
    await pageStyles(
      hamur,
      generatedPages(hamur).map((route) => route.file),
    ),
  )
}

export interface DevPageStyles {
  /**
   * Lists the stylesheets again, after a rescan or when the last listing read one of the saved `files`, and writes the client
   * module of each page whose list changed; true when one did. A failed build keeps the last lists, as the server rebuild of the
   * same save reports it; a stylesheet the client cannot import is reported here, as that build does not see it.
   */
  refresh(files?: string[]): Promise<boolean>
}

/** `preparePageStyles` for `hamur dev`, which builds `graph` for each listing. */
export function createDevPageStyles(
  hamur: HamurContext,
  graph: ServerGraph,
  report: (error: unknown) => void,
): DevPageStyles {
  /** `undefined` after a failed build, whose files are unknown: every save lists again. */
  let inputs: Set<string> | undefined = new Set()
  return {
    async refresh(files) {
      const pages = generatedPages(hamur)
      if (!pages.length) {
        inputs = new Set()
        setPageStyles(hamur, new Map())
        return false
      }
      const known = inputs
      if (files && known && !files.some((file) => !PLAIN_STYLE.test(file) && known.has(realPath(file)))) return false
      let read: PageStyles
      try {
        read = await readPageStyles(
          hamur,
          pages.map((route) => route.file),
          graph,
        )
      } catch (error) {
        inputs = undefined
        if (error instanceof DiagnosticError && error.code === "HAMUR_E1477") report(error)
        return false
      }
      inputs = read.inputs
      const changed = setPageStyles(hamur, read.styles)
      for (const route of changed) pageComponentFile(hamur, route, "client")
      return changed.length > 0
    },
  }
}
