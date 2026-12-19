import { existsSync } from "node:fs"
import { basename, dirname, extname, isAbsolute, join, relative, resolve } from "node:path"
import { pathToFileURL } from "node:url"
import { shownPath } from "../config/errors.ts"
import { HAMUR_E3078 } from "../shared/diagnostics/client/HAMUR_E3078.ts"
import type { PageScript } from "../app/head.ts"
import { diagnostic, DiagnosticError } from "../shared/diagnostics/index.ts"
import { buildLogger } from "../log/index.ts"
import { slashPath } from "../shared/slash-path.ts"
import { withIgnoreList } from "../shared/sourcemap.ts"
import { ASSET_EXTENSIONS, dataURI, fileHash, SCRIPT_KINDS, sha256Hex } from "./assets.ts"
import { withoutTrailer } from "./chunks.ts"
import { clientOutDir } from "./client.ts"
import type { HamurContext } from "./context.ts"
import { targetDefines } from "./defines.ts"
import { envReadMessage, leftEnvReads } from "./env-reads.ts"
import { BUN_POLYFILLS, matches, serverOnlyFile } from "./import-guard.ts"
import { mapImport } from "./imports.ts"
import type { SourceRoots } from "./layers.ts"
import { fromRealPath, metafilePath, realPath } from "./paths.ts"
import { writeGenerated } from "./server-only-pages.ts"
import { publicPath } from "./shared.ts"
import { clientSourcemap } from "./sourcemap.ts"

export const PAGE_SCRIPT_EXTENSIONS: ReadonlySet<string> = new Set(["js", "mjs", "ts", "mts"])

const CODE_EXTENSIONS = new Set(["js", "mjs", "cjs", "ts", "mts", "cts", "json"])
const OTHER_EXTENSIONS = ["vue", "svelte", "tsx", "jsx", "mdx", "css", "scss", "sass", "less", "styl"]
const REMOTE = /^(?:https?:|data:)/
/** A scheme or a plugin's namespace, not the letter of a Windows drive. */
const NAMESPACED = /^[a-z][a-z0-9+.-]+:/i
const QUERY = /\?[a-z][a-z-]*(?:&[a-z]+)?$/
// The release build rewrites the literal source text of an import.meta.url read, so it is never written whole.
const OWN_URL = ["import", "meta", "url"].join(".")

const NO_CLIENT = "it runs without Hamur's client"
const SERVER_CODE = "it is server code"
const NO_BROWSER = "a browser does not have it"
const CODE_ONLY = "it holds JavaScript, TypeScript and JSON only"

type BuildSettings = Pick<
  Bun.BuildConfig,
  "define" | "conditions" | "features" | "drop" | "sourcemap" | "inputSourcemaps"
>

/** What the child process that bundles a page script is given, as JSON. */
export interface PageScriptJob {
  /** The module that wraps the page script, which the build starts from. */
  entry: string
  roots: SourceRoots
  /** `build.importProtection.client.deny`. */
  deny: Array<string | { source: string; flags: string }>
  build: BuildSettings
}

/** An import a page script cannot hold, by the file that writes it. */
export interface RefusedImport {
  importer: string
  specifier: string
  reason: string
}

export interface BuiltPageScript {
  text: string
  map?: string
}

const extensionOf = (file: string): string => extname(file).slice(1).toLowerCase()

/** The message for a default export that is not a function, with `{type}` left for the browser to fill in. */
const notFunction = (shown: string, dev: boolean): string => {
  const { code, text, message } = new DiagnosticError(HAMUR_E3078, { file: shown, type: "{type}" })
  return dev ? message : `${code} ${text}`
}

/** `start` and `stop` run the page script's default export and its cleanup; it starts by itself where a `script` element loaded it. */
const wrapper = (file: string, message: string): string => `import * as page from ${JSON.stringify(file)};
let running = false;
let cleanup;
export function start() {
  if (running) return;
  running = true;
  const run = page.default;
  if (run === undefined) return;
  if (typeof run !== "function") throw new Error(${JSON.stringify(message)}.replace("{type}", typeof run));
  cleanup = run();
}
export function stop() {
  if (!running) return;
  running = false;
  const last = cleanup;
  cleanup = undefined;
  if (typeof last === "function") last();
}
if ([...document.scripts].some((script) => script.src === ${OWN_URL})) {
  try {
    start();
  } catch (error) {
    reportError(error);
  }
}
`

/** Writes the module that wraps the page script `file` and says how the child process builds it, by the client build's settings. */
export function pageScriptJob(hamur: HamurContext, file: string): PageScriptJob {
  const { dev, rootDir, buildDir, srcDir, serverDir, layers, build } = hamur.options
  const conditions = [...(dev ? [] : ["browser", "production"]), ...(build.conditions.client ?? [])]
  const drop = dev ? [] : (build.drop.client ?? [])
  const maps = clientSourcemap(hamur.options) !== "none"
  return {
    entry: writeGenerated(
      join(buildDir, "page-scripts", sha256Hex(relative(rootDir, file)), `${basename(file, extname(file))}.js`),
      wrapper(file, notFunction(shownPath(rootDir, file), dev)),
    ),
    roots: {
      rootDir,
      srcDir,
      serverDir,
      layers: layers.map((layer) => ({
        rootDir: layer.rootDir,
        srcDir: layer.srcDir,
        serverDir: layer.serverDir,
      })),
    },
    deny: (build.importProtection?.client?.deny ?? []).map((entry) =>
      typeof entry === "string" ? entry : { source: entry.source, flags: entry.flags },
    ),
    build: {
      define: targetDefines(hamur.options, hamur.env, "client"),
      sourcemap: maps ? "external" : "none",
      ...(maps && !dev ? { inputSourcemaps: true } : {}),
      ...(conditions.length ? { conditions } : {}),
      ...(build.features.length ? { features: build.features } : {}),
      ...(drop.length ? { drop } : {}),
    },
  }
}

/** The child's plugin that notes each import the page script cannot hold and leaves it out of the bundle, and the check of the files its build read. */
export function pageScriptGuard(job: PageScriptJob): {
  plugin: Bun.BunPlugin
  /** Notes the refused files an import reached without naming them (a package's export, tsconfig `paths`). */
  inspect(metafile: Bun.BuildMetafile): void
  /** By importer, then by specifier. */
  refused(): RefusedImport[]
} {
  const deny = job.deny.map((entry) => (typeof entry === "string" ? entry : new RegExp(entry.source, entry.flags)))
  const serverOnly = serverOnlyFile({ options: job.roots })
  const entry = realPath(job.entry)
  const otherFile = `\\.(?:${[...OTHER_EXTENSIONS, ...ASSET_EXTENSIONS].join("|")})$`
  const otherSpecifier = new RegExp(otherFile, "i")
  const found = new Map<string, RefusedImport>()

  const specifierReason = (path: string): string | undefined => {
    if (/^#?hamur(?:\/|$)|^@hamur\/adapter-/.test(path)) return NO_CLIENT
    if (/^#server(?:\/|$)|^server-only$/.test(path) || matches(deny, path)) return SERVER_CODE
    // `bun:bundle` is read by the bundler, which folds its `feature()` calls.
    if (path !== "bun:bundle" && /^(?:node:|bun(?::|$))/.test(path)) return NO_BROWSER
    return QUERY.test(path) || otherSpecifier.test(path) ? CODE_ONLY : undefined
  }
  const fileReason = (file: string): string | undefined =>
    serverOnly(file) ? SERVER_CODE : CODE_EXTENSIONS.has(extensionOf(file)) ? undefined : CODE_ONLY
  const namedFile = (path: string, from: string): string | undefined => {
    if (!/^[.#/]/.test(path) && !isAbsolute(path)) return undefined
    try {
      return Bun.resolveSync(mapImport(path, from), from)
    } catch {
      return undefined
    }
  }
  const note = (importer: string, specifier: string, reason: string) =>
    void found.set(`${importer}\0${specifier}`, { importer, specifier, reason })

  const check = ({ path, importer, resolveDir, kind }: Bun.OnResolveArgs): Bun.OnResolveResult | undefined => {
    if (!SCRIPT_KINDS.has(kind) || REMOTE.test(path) || !isAbsolute(importer)) return undefined
    if (importer.startsWith(BUN_POLYFILLS) || realPath(importer) === entry) return undefined
    let reason = specifierReason(path)
    if (reason === undefined) {
      const file = namedFile(path, resolveDir || dirname(importer))
      reason = file === undefined ? undefined : fileReason(file)
    }
    if (reason === undefined) return undefined
    note(importer, path, reason)
    return { path, external: true }
  }

  return {
    plugin: {
      name: "hamur-page-script",
      setup(build) {
        const named = deny.flatMap((item) =>
          typeof item === "string" ? [`${item.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?:/|$)`] : [],
        )
        // Other bare specifiers are left out: a filter that matches one changes how Bun resolves it.
        const start = [
          "[.#/]",
          "[A-Za-z]:[\\\\/]",
          "hamur(?:/|$)",
          "@hamur/adapter-",
          "server-only$",
          "node:",
          "bun(?::|$)",
        ]
        build.onResolve(
          { filter: new RegExp(`^(?:${[...start, ...named].join("|")})|${QUERY.source}|${otherFile}`, "i") },
          check,
        )
        for (const item of deny)
          if (item instanceof RegExp)
            build.onResolve({ filter: new RegExp(item.source, item.flags.replace(/[gy]/g, "")) }, check)
      },
    },
    inspect(metafile) {
      for (const [key, { imports }] of Object.entries(metafile.inputs)) {
        const importer = metafilePath(key)
        if (realPath(importer) === entry) continue
        for (const { path, original, external } of imports) {
          const file = metafilePath(path)
          if (external || !existsSync(file)) continue
          const reason = fileReason(file)
          if (reason !== undefined) note(importer, original ?? path, reason)
        }
      }
    },
    refused: () =>
      [...found.values()].sort(
        (a, b) => a.importer.localeCompare(b.importer) || a.specifier.localeCompare(b.specifier),
      ),
  }
}

/** A page script's import graph holds a module a page script cannot hold. */
export class PageScriptImportError extends DiagnosticError {
  /** The files the build read and the one that writes the import, so a save of one builds the page script again. */
  readonly inputs: readonly string[]
  constructor(
    rootDir: string,
    file: string,
    { importer, specifier, reason }: RefusedImport,
    inputs: readonly string[],
  ) {
    super(
      "HAMUR_E1480",
      diagnostic("HAMUR_E1480", {
        importer: shownPath(rootDir, importer),
        specifier: JSON.stringify(specifier),
        reason,
        script: shownPath(rootDir, file),
      }),
    )
    this.inputs = inputs
  }
}

/** The page script `file`, named by `importer`, must not be server code itself. */
export function checkPageScriptFile(hamur: HamurContext, file: string, importer: string, specifier: string): void {
  if (serverOnlyFile(hamur)(file))
    throw new PageScriptImportError(
      hamur.options.rootDir,
      file,
      { importer: importer || file, specifier, reason: SERVER_CODE },
      [],
    )
}

const warned = new Set<string>()

/** A `process.env.<NAME>` left in the built text is the client build's error; `hamur dev` warns, as it does for a client module. */
export async function checkPageScriptEnv(hamur: HamurContext, inputs: Iterable<string>, text: string): Promise<void> {
  const { rootDir, dev } = hamur.options
  const reads = (await leftEnvReads(inputs, text)).map((read) => envReadMessage(rootDir, read))
  if (!reads.length) return
  if (!dev) throw new DiagnosticError("HAMUR_E1179", diagnostic("HAMUR_E1179", { reads: reads.join("\n") }))
  for (const read of reads)
    if (!warned.has(read)) {
      warned.add(read)
      buildLogger("hamur").warn(read)
    }
}

const withComment = (text: string, url: string): string => `${text}\n//# sourceMappingURL=${url}\n`

/**
 * The map of the page script `file` with each source named from the folder of the built file, or as a `file:` URL in dev, as a
 * worker's. A build without `outdir` names them from its working directory, which is the folder of `file`.
 */
function placedMap(hamur: HamurContext, file: string, text: string): string {
  const { dev, rootDir, build } = hamur.options
  const from = realPath(dirname(file))
  const shown = fromRealPath([rootDir])
  const map = JSON.parse(text) as { sources: string[] }
  map.sources = map.sources.map((source) => {
    if (NAMESPACED.test(source)) return source
    const path = shown(resolve(from, source))
    return dev ? pathToFileURL(path).href : slashPath(relative(clientOutDir(hamur), path))
  })
  return JSON.stringify(build.sourcemapIgnoreList === false ? map : withIgnoreList(map))
}

/**
 * What `import script from "./x.ts?script"` gives: the head entry of the built file, `<name>-<16 hex>.js` beside the client's,
 * written by whichever build loads it first, or a `data:` URI under `build.clientBundle: "inline"`. In dev `write` puts the text
 * on disk and gives its URL; its map is inline and it has no `integrity`.
 */
export async function pageScriptValue(
  hamur: HamurContext,
  file: string,
  built: BuiltPageScript,
  write: (text: string) => Promise<string>,
): Promise<PageScript> {
  const { dev, app, build } = hamur.options
  const body = withoutTrailer(built.text).replace(/\n+$/, "")
  const map = built.map === undefined ? undefined : placedMap(hamur, file, built.map)
  const embedded = dev || build.clientBundle === "inline"
  let text = body
  let src: string
  if (embedded) {
    if (map !== undefined)
      text = withComment(body, `data:application/json;base64,${Buffer.from(map).toString("base64")}`)
    src = dev ? await write(text) : dataURI("script.js", new TextEncoder().encode(text))
  } else {
    const name = `${basename(file, extname(file))}-${fileHash(body, build.hashSalt)}.js`
    if (map !== undefined && clientSourcemap(hamur.options) === "linked")
      text = withComment(body, `${encodeURIComponent(name)}.map`)
    const target = join(clientOutDir(hamur), name)
    await Promise.all([Bun.write(target, text), ...(map === undefined ? [] : [Bun.write(`${target}.map`, map)])])
    src = `${publicPath(hamur)}${name}`
  }
  return {
    type: "module",
    src,
    "data-hamur-script": "",
    ...(build.sri && !dev
      ? { integrity: `${build.sri}-${new Bun.CryptoHasher(build.sri).update(text).digest("base64")}` }
      : {}),
    ...(app.crossOrigin ? { crossorigin: app.crossOrigin } : {}),
  }
}
