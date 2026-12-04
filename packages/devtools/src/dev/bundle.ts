import { existsSync, realpathSync } from "node:fs"
import { dirname, isAbsolute, resolve } from "node:path"

export type PanelBuild = { files: Map<string, Blob> } | { error: string }

export interface PanelBundle {
  /** The in-memory build, made on the first call and kept until `drop`; a failed one is made again on the next call. */
  build(): Promise<PanelBuild>
  /** Forgets the build when `file` is one of its inputs; true when it did. */
  drop(file: string): boolean
}

export const VIEWS_MODULE = "#hamur/devtools-views"

/** The module `#hamur/devtools-views`: one lazy import per module tab, so each view is a chunk of the panel build. */
export function viewsSource(views: Array<{ name: string; entry: string }>): string {
  return `export const views = {\n${views.map(({ name, entry }) => `  ${JSON.stringify(name)}: () => import(${JSON.stringify(entry)}),\n`).join("")}};\n`
}

/** `Bun.build` of the panel and the module tabs' views, kept in memory and served below `<baseURL>_hamur/devtools/`. */
export function createPanelBundle(
  entry: string,
  views: () => Array<{ name: string; entry: string }> = () => [],
  define: Record<string, string> = {},
): PanelBundle {
  const root = dirname(dirname(entry))
  let built: Promise<PanelBuild> | undefined
  let inputs = new Set<string>()

  /** A metafile input key is relative to a base the build does not name, so each base is tried and the file's real path kept. */
  const realInputs = (input: string): string[] => {
    const candidates = isAbsolute(input) ? [input] : [resolve(root, input), resolve(process.cwd(), input)]
    return [...new Set(candidates.filter((path) => existsSync(path)).map((path) => realpathSync(path)))]
  }

  async function run(): Promise<PanelBuild> {
    const result = await Bun.build({
      entrypoints: [entry],
      root,
      target: "browser",
      format: "esm",
      splitting: true,
      minify: false,
      sourcemap: "inline",
      metafile: true,
      naming: { entry: "panel.[ext]", chunk: "chunk-[hash].[ext]" },
      define,
      throw: false,
      plugins: [
        {
          name: "hamur-devtools-views",
          setup(build) {
            build.onResolve({ filter: /^#hamur\/devtools-views$/ }, () => ({
              path: "views",
              namespace: "hamur-devtools",
            }))
            build.onLoad({ filter: /^views$/, namespace: "hamur-devtools" }, () => ({
              contents: viewsSource(views()),
              loader: "js",
            }))
          },
        },
      ],
    }).catch((error: unknown) => ({
      success: false as const,
      logs: [error],
      outputs: [] as Bun.BuildArtifact[],
      metafile: undefined,
    }))
    if (!result.success)
      return {
        error: `The devtools panel build failed:\n${result.logs.map((log) => (log instanceof Error ? log.message : String(log))).join("\n")}`,
      }
    inputs = new Set(Object.keys(result.metafile?.inputs ?? {}).flatMap(realInputs))
    return { files: new Map(result.outputs.map((output) => [output.path.replace(/^\.\//, ""), output])) }
  }

  return {
    build: () =>
      (built ??= run().then((result) => {
        if ("error" in result) built = undefined
        return result
      })),
    drop(file) {
      if (!built || !inputs.has(existsSync(file) ? realpathSync(file) : file)) return false
      built = undefined
      inputs = new Set()
      return true
    },
  }
}
