import { dirname, isAbsolute, relative, sep } from "node:path"
import { diagnostic, DiagnosticError } from "../shared/diagnostics/index.ts"
import { slashPath } from "../shared/slash-path.ts"
import { markedStyles } from "../shared/style-mark.ts"
import { assetPlugin, devAssetUrl } from "./assets.ts"
import type { HamurContext } from "./context.ts"
import { doorTable, handedHandlers } from "./functions.ts"
import { resetIslandOnly } from "./island-only.ts"
import { metafilePath, realPath, realPathOf } from "./paths.ts"
import {
  generatedPages,
  pageComponentFile,
  serverComponentFile,
  serverStyleEntries,
  serverStyleSource,
  setPageStyles,
  styleListOf,
} from "./server-only-pages.ts"
import { completeServerConfig, serverConfig, serverPlugins } from "./server.ts"
import { placedHooks, runBuild } from "./shared.ts"
import { createStyleMarks, isLost, lostName } from "./style-marks.ts"
import { VIRTUAL_NAMESPACE } from "./vfs.ts"

const outputKey = (path: string) => path.replace(/^\.\//, "")

/** The server build's config as `hamur build` has it, every hook on `build:server:config` run, with `styles` for its stylesheets. */
async function productionConfig(
  hamur: HamurContext,
  entrypoints: string[],
  styles: Bun.BunPlugin[],
): Promise<Bun.BuildConfig> {
  const assetUrl = async (file: string) => devAssetUrl(hamur, file)
  const config: Bun.BuildConfig = {
    ...serverConfig(hamur, serverPlugins(hamur, assetUrl, assetPlugin(hamur, "hamur-assets", assetUrl), styles, true)),
    entrypoints: [...entrypoints],
  }
  await completeServerConfig(hamur, config)
  return config
}

/** The config of the server's module graph from `entrypoints`, given the plugins that answer its stylesheets. */
export type ServerGraph = (
  hamur: HamurContext,
  entrypoints: string[],
  styles: Bun.BunPlugin[],
) => Bun.BuildConfig | Promise<Bun.BuildConfig>

/** The deepest directory that holds every one of `files`. */
function sharedDir(files: string[]): string {
  let dir = dirname(files[0]!)
  while (dirname(dir) !== dir && !files.every((file) => isInside(dir, file))) dir = dirname(dir)
  return dir
}

const isInside = (dir: string, file: string) => {
  const path = relative(dir, file)
  return path !== ".." && !path.startsWith(`..${sep}`) && !isAbsolute(path)
}

/** A file whose stylesheets the pass lists, and the module it builds from: the file itself for a page, a module of its own for a server-only component. */
interface Listed {
  file: string
  entry: string
}

/** Answers the list of document components with none, so a page with a renderer lists no stylesheet of them: each is listed by itself. */
const noDocumentComponents: Bun.BunPlugin = {
  name: "hamur-no-document-components",
  setup(build) {
    const namespace = "hamur-no-document-components"
    build.onResolve({ filter: /^#hamur\/markdown-components$/ }, ({ path }) => ({ path, namespace }))
    build.onLoad({ filter: /.*/, namespace }, () => ({ contents: "export default {};\n", loader: "js" }))
  },
}

const ofFiles = (files: string[]): Listed[] => files.map((file) => ({ file, entry: file }))

/** The pages whose client module stands for the page file, the server-only components, the server islands and the components documents name. */
function listedFiles(hamur: HamurContext): Listed[] {
  return [
    ...ofFiles(generatedPages(hamur).map((route) => route.file)),
    ...serverStyleEntries(hamur).map((entry) => ({ file: entry.file, entry: serverStyleSource(hamur, entry) })),
  ]
}

interface PageStyles {
  styles: Map<string, string[]>
  /** The real path of each file the build read. */
  inputs: Set<string>
  /** The ids of the handlers the files hand on, to a form for one. */
  handlers: string[]
}

const NO_STYLES: PageStyles = { styles: new Map(), inputs: new Set(), handlers: [] }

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

/** What the code from `entries` hands on; a chunk only the definition of a handler reaches is the server's own code. */
async function handlersOf(
  hamur: HamurContext,
  { outputs }: Bun.BuildMetafile,
  artifacts: ReadonlyMap<string, Bun.BuildArtifact>,
  entries: ReadonlySet<string>,
): Promise<string[]> {
  const chunks = new Map(Object.entries(outputs).map(([path, output]) => [outputKey(path), output]))
  const definitions = new Set([...doorTable(hamur).files.keys()].map(realPath))
  const pointOf = (path: string) => {
    const point = chunks.get(path)?.entryPoint
    return point === undefined ? undefined : realPath(metafilePath(point))
  }
  const reached = new Set([...chunks.keys()].filter((path) => entries.has(pointOf(path) ?? "")))
  for (const path of reached)
    for (const { path: target } of chunks.get(path)!.imports) {
      const key = outputKey(target)
      if (chunks.has(key) && !definitions.has(pointOf(key) ?? "")) reached.add(key)
    }
  const texts = [...reached].flatMap((path) => (path.endsWith(".css") ? [] : (artifacts.get(path)?.text() ?? [])))
  return [...new Set((await Promise.all(texts)).flatMap(handedHandlers))]
}

async function readPageStyles(hamur: HamurContext, listed: Listed[], graph: ServerGraph): Promise<PageStyles> {
  const styles = new Map<string, string[]>()
  const entrypoints = [...new Set(listed.map(({ entry }) => entry))]
  resetIslandOnly(hamur)
  const marks = createStyleMarks(hamur)
  const config = await graph(hamur, entrypoints, [noDocumentComponents, ...marks.plugins])
  // With a page of a layer outside the app, `[dir]` of its output would leave the output directory.
  const outside = entrypoints.some((file) => !isInside(realPath(hamur.options.rootDir), realPath(file)))
  const output = await runBuild(
    {
      ...config,
      plugins: marks.wrap(placedHooks(hamur, config.plugins ?? [], "server")),
      entrypoints,
      ...(outside ? { root: sharedDir(entrypoints.map(realPath)) } : {}),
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
  for (const { file, entry: path } of listed) {
    const entry = realPath(path)
    if (!bundles.has(entry)) throw new Error(`The build of the page stylesheets produced no output for ${file}.`)
    const bundle = bundles.get(entry)
    const css = bundle === undefined ? "" : await artifacts.get(bundle)!.text()
    const ids = markedStyles(css)
    const lost = ids.find(isLost)
    if (lost !== undefined || css.replace(COMMENT, "").replace(MARK_RULE, "").trim())
      throw new DiagnosticError(
        "HAMUR_E1477",
        diagnostic("HAMUR_E1477", {
          file: slashPath(relative(hamur.options.rootDir, file)),
          style: lost === undefined ? unmarkedStyle(metafile, bundle!, ids) : lostName(lost),
        }),
      )
    styles.set(file, ids)
  }
  return {
    styles,
    inputs: new Set(Object.keys(metafile.inputs).map((input) => realPath(metafilePath(input)))),
    handlers: await handlersOf(hamur, metafile, artifacts, new Set(entrypoints.map(realPath))),
  }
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
  return files.length ? (await readPageStyles(hamur, ofFiles(files), graph)).styles : new Map()
}

/**
 * Lists the stylesheets of each page whose client module stands for the page file, and of each server-only component and server
 * island, so their client modules can import them; no build runs without such a file. Returns the ids of the handlers those files
 * hand on, which the client build, having no code of them, does not name.
 */
export async function preparePageStyles(hamur: HamurContext): Promise<string[]> {
  const listed = listedFiles(hamur)
  const { styles, handlers } = listed.length ? await readPageStyles(hamur, listed, productionConfig) : NO_STYLES
  setPageStyles(hamur, styles)
  return handlers
}

export interface DevPageStyles {
  /**
   * Lists the stylesheets again, when no `files` are given, the last listing read one of them, or other pages need a list, and
   * writes the client module of each page and server-only component whose list changed; true when one did, or a server
   * island's does, as its imports are in the client entry. Any other save runs no build. A failed build
   * keeps the last lists, as the server rebuild of the same save reports it; a stylesheet the client cannot import is reported
   * here, as that build does not see it.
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
  let listed = ""
  return {
    async refresh(files) {
      const pages = listedFiles(hamur)
      if (!pages.length) {
        inputs = new Set()
        listed = ""
        setPageStyles(hamur, new Map())
        return false
      }
      const known = inputs
      const before = listed
      listed = JSON.stringify(pages.map(({ file }) => file))
      if (
        files &&
        known &&
        listed === before &&
        !files.some((file) => !PLAIN_STYLE.test(file) && known.has(realPath(file)))
      )
        return false
      let read: PageStyles
      try {
        read = await readPageStyles(hamur, pages, graph)
      } catch (error) {
        inputs = undefined
        if (error instanceof DiagnosticError && error.code === "HAMUR_E1477") report(error)
        return false
      }
      inputs = read.inputs
      const entries = serverStyleEntries(hamur)
      const was = entries.map((entry) => JSON.stringify(styleListOf(hamur, entry.file)))
      const changed = setPageStyles(hamur, read.styles)
      for (const route of changed) pageComponentFile(hamur, route, "client")
      const moved = entries.filter((entry, at) => was[at] !== JSON.stringify(styleListOf(hamur, entry.file)))
      for (const entry of moved) if (entry.kind === "component") serverComponentFile(hamur, entry, "client")
      return changed.length + moved.length > 0
    },
  }
}
