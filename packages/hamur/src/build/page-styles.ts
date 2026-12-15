import { markedStyles, styleMark } from "../shared/style-mark.ts"
import { kitState } from "../kit/context.ts"
import { serverTargetOf } from "../presets/index.ts"
import { assetPlugin, devAssetUrl } from "./assets.ts"
import type { HamurContext } from "./context.ts"
import { cssModulesPlugin } from "./css-modules.ts"
import { resetIslandOnly } from "./island-only.ts"
import { metafilePath, realPath } from "./paths.ts"
import { completeServerConfig, serverConditions, serverPlugins } from "./server.ts"
import { defines, runBuild } from "./shared.ts"
import { virtualId } from "./vfs.ts"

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

/**
 * The stylesheets the server's module graph of each of `files` reaches, as import specifiers in cascade order: a build of the
 * server's graph whose stylesheets are style marks, which Bun bundles in the order of a client build. Nothing is written.
 */
export async function pageStyles(hamur: HamurContext, files: string[]): Promise<Map<string, string[]>> {
  const styles = new Map<string, string[]>()
  if (!files.length) return styles
  resetIslandOnly(hamur)
  const { options, adapter } = hamur
  const target = serverTargetOf(options)
  const conditions = serverConditions(hamur, target)
  const assetUrl = async (file: string) => devAssetUrl(hamur, file)
  const config: Bun.BuildConfig = {
    entrypoints: [...new Set(files)],
    root: options.rootDir,
    target,
    format: "esm",
    ...(conditions.length ? { conditions } : {}),
    define: defines(hamur, "server"),
    plugins: serverPlugins(hamur, assetUrl, assetPlugin(hamur, "hamur-assets", assetUrl), [
      cssModulesPlugin(hamur, "server", { marks: true }),
      styleMarksPlugin(hamur),
    ]),
    external: options.build.external,
  }
  if (adapter.jsx) config.jsx = adapter.jsx
  await completeServerConfig(hamur, config)
  const output = await runBuild(
    {
      ...config,
      outdir: undefined,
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

  const artifacts = new Map(output.outputs.map((artifact) => [outputKey(artifact.path), artifact]))
  const bundles = new Map<string, string | undefined>()
  for (const [path, { entryPoint, cssBundle }] of Object.entries(output.metafile!.outputs))
    if (entryPoint !== undefined && !path.endsWith(".css"))
      bundles.set(realPath(metafilePath(entryPoint)), cssBundle && outputKey(cssBundle))
  for (const file of files) {
    const entry = realPath(file)
    if (!bundles.has(entry)) throw new Error(`The build of the page stylesheets produced no output for ${file}.`)
    const bundle = bundles.get(entry)
    styles.set(file, bundle === undefined ? [] : markedStyles(await artifacts.get(bundle)!.text()))
  }
  return styles
}
