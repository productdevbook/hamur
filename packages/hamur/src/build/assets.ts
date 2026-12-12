import { readFileSync, statSync } from "node:fs"
import { mkdir, readFile, rename, writeFile } from "node:fs/promises"
import { basename, extname, join, relative } from "node:path"
import { BUN_LOADER_EXTENSIONS } from "../shared/bun-loaders.ts"
import { shownPath } from "../config/errors.ts"
import { DiagnosticError } from "../shared/diagnostics/index.ts"
import { mapImport } from "./imports.ts"
import { clientOutDir } from "./client.ts"
import type { HamurContext } from "./context.ts"
import { readImageMeta } from "./image-size.ts"
import { namespaceFile, namespacePath } from "./paths.ts"
import { createImportReader, importUses } from "./import-attributes.ts"
import { publicFileAt } from "../kit/assets.ts"
import { publicPath } from "./shared.ts"
import { parseSvg } from "./svg.ts"
import type { ChainStep } from "./transform-chain.ts"
import { relativeFileImports } from "./vfs.ts"

export const ASSET_EXTENSIONS = [
  "png",
  "jpg",
  "jpeg",
  "gif",
  "webp",
  "avif",
  "svg",
  "ico",
  "bmp",
  "woff",
  "woff2",
  "ttf",
  "otf",
  "eot",
  "mp4",
  "webm",
  "ogg",
  "mp3",
  "wav",
  "flac",
  "aac",
  "pdf",
  "apng",
  "jfif",
  "pjpeg",
  "pjp",
  "cur",
  "jxl",
  "opus",
  "mov",
  "m4a",
  "vtt",
  "webmanifest",
]

const extensionFilter = (extensions: readonly string[]) => new RegExp(`\\.(?:${extensions.join("|")})$`, "i")
export const META_EXTENSIONS = new Set(["png", "jpg", "jpeg", "gif", "webp", "avif", "svg"])
export const PLACEHOLDER_EXTENSIONS = new Set(["png", "jpg", "jpeg", "webp", "gif"])
export const SCRIPT_KINDS = new Set(["import-statement", "dynamic-import", "require-call"])
const NAMESPACE = "hamur-asset"

const clashMessage = (shown: string, types: Iterable<string>) => {
  const [first, second] = [...types].sort((a, b) => Number(a === "file") - Number(b === "file") || a.localeCompare(b))
  return `${shown} is imported with type "${first}" and type "${second}"; Bun 1.4.4 loads a file once per build`
}

export function sha256Hex(data: string | Uint8Array): string {
  return new Bun.CryptoHasher("sha256").update(data).digest("hex").slice(0, 8)
}

/** The 16 hex characters that name a client JS or CSS file, over `salt` (`build.hashSalt`) and its content. */
export function fileHash(data: string | Uint8Array, salt: string): string {
  return new Bun.CryptoHasher("sha256").update(salt).update("\0").update(data).digest("hex").slice(0, 16)
}

export function assetName(file: string, hash: string): string {
  const extension = extname(file)
  return `${basename(file, extension)}-${hash}${extension}`
}

export function resolveAsset(hamur: HamurContext, path: string, resolveDir: string): string | undefined {
  try {
    return Bun.resolveSync(mapImport(path, resolveDir || hamur.options.rootDir), resolveDir || hamur.options.rootDir)
  } catch {
    return undefined
  }
}

const CSS_ROOT = /^\/(?!\/)/

/** A CSS `url()` that starts with one `/` names a file served from `publicDir`, a layer's or a `publicAssets` entry, and stays that URL below `app.baseURL`. */
function publicCssUrl(hamur: HamurContext, path: string, importer: string, resolveDir: string): string | undefined {
  if (publicFileAt(hamur, path)) return `${hamur.options.app.baseURL.replace(/\/+$/, "")}${path}`
  if (resolveAsset(hamur, path, resolveDir)) return undefined
  throw new DiagnosticError(
    "HAMUR_E1349",
    `url(${path}) names no file of public/; put the file at public${path}, or write a path relative to the stylesheet`,
    importer ? { at: shownPath(hamur.options.rootDir, importer) } : undefined,
  )
}

const CSS_RELATIVE = /^(?![a-zA-Z][a-zA-Z0-9+.-]*:|[/#]|\.\.?\/)/

/** A CSS `url()` names a file next to the stylesheet unless it has a scheme or starts with `/`, `#`, `./` or `../`; only when no such file exists does it resolve as a package or an `imports` entry. */
function resolveCssUrl(hamur: HamurContext, path: string, resolveDir: string): { file?: string; bare: boolean } {
  if (CSS_RELATIVE.test(path)) {
    try {
      return { file: Bun.resolveSync(`./${path}`, resolveDir || hamur.options.rootDir), bare: true }
    } catch {}
  }
  return { file: resolveAsset(hamur, path, resolveDir), bare: false }
}

/** The SVG component modules of `?component`, by file; written under `<buildDir>/svg` so the adapter's compile plugin reads them as files. */
export function svgModules(hamur: HamurContext) {
  const modules = new Map<string, { mtimeMs: number; path: Promise<string> }>()
  const write = async (file: string): Promise<string> => {
    const made = hamur.adapter.svgComponent!.module(
      parseSvg(await readFile(file, "utf8"), file, shownPath(hamur.options.rootDir, file)),
    )
    const dir = join(hamur.options.buildDir, "svg")
    const path = join(
      dir,
      `${basename(file, extname(file))}-${sha256Hex(relative(hamur.options.rootDir, file))}${made.extension}`,
    )
    const contents = relativeFileImports(made.contents, path)
    const written = await readFile(path, "utf8").catch(() => undefined)
    if (written !== contents) {
      await mkdir(dir, { recursive: true })
      // The client and server builds write the same file at once; a rename never shows the other a partial one.
      const temporary = `${path}.${process.pid}-${Math.random().toString(36).slice(2)}.tmp`
      await writeFile(temporary, contents)
      await rename(temporary, path)
    }
    return path
  }
  return (file: string): Promise<string> => {
    const mtimeMs = statSync(file).mtimeMs
    const cached = modules.get(file)
    if (cached && cached.mtimeMs === mtimeMs) return cached.path
    const entry = { mtimeMs, path: write(file) }
    modules.set(file, entry)
    entry.path.catch(() => {
      if (modules.get(file) === entry) modules.delete(file)
    })
    return entry.path
  }
}

/**
 * Loads a script import of an asset file as `export default "<url>"`, or, for the `hamur-asset` modules `hamur-query` resolves, as the `ImageMeta` of the file for `?meta`;
 * `url` names the file and may emit it. `?placeholder` loads the ThumbHash data URL of `Bun.Image#placeholder()`. A CSS
 * `url()` (kind `internal`) keeps Bun's own handling unless `cssUrl` answers a URL for the file; `@import` is never touched.
 * An import with `with { type: "<t>" }`, `<t>` other than `"file"`, is Bun's: Bun 1.4.4 passes no attributes to `onResolve`,
 * so the importer's source says.
 */
export function assetPlugin(
  hamur: HamurContext,
  name: string,
  url: (file: string) => Promise<string>,
  cssUrl?: (file: string) => Promise<string | undefined>,
): Bun.BunPlugin {
  return {
    name,
    setup(build) {
      const claimed = new Map<string, Set<string>>()
      const read = createImportReader()
      const typesOf = (importer: string, namespace: string, path: string): Set<string> | undefined => {
        const uses = read(importer, namespace, path)
        return uses && new Set(uses.map((use) => use.type))
      }
      build.onStart(() => claimed.clear())
      const metas = new Map<string, { mtimeMs: number; header: ReturnType<typeof readImageMeta> }>()
      build.onResolve(
        { filter: extensionFilter([...ASSET_EXTENSIONS, ...hamur.options.build.assetsInclude]) },
        async ({ path, resolveDir, kind, importer, namespace }) => {
          if (kind === "internal") {
            if (CSS_ROOT.test(path)) {
              const url = publicCssUrl(hamur, path, importer, resolveDir)
              if (url !== undefined) return { path: url, external: true }
            }
            const { file, bare } = resolveCssUrl(hamur, path, resolveDir)
            if (!file) return undefined
            const external = cssUrl && (await cssUrl(file))
            if (external !== undefined) return { path: external, external: true }
            return bare ? { path: file } : undefined
          }
          if (!SCRIPT_KINDS.has(kind)) return undefined
          const file = resolveAsset(hamur, path, resolveDir)
          if (!file) return undefined
          const types = new Set(typesOf(importer, namespace, path) ?? ["file"])
          const seen = claimed.get(file)
          if (seen) for (const type of seen) types.add(type)
          claimed.set(file, types)
          if (types.size > 1) {
            if (seen && seen.size > 1) return undefined
            throw new Error(clashMessage(shownPath(hamur.options.rootDir, file), types))
          }
          return types.has("file")
            ? { path: namespacePath(hamur.options.rootDir, file), namespace: NAMESPACE }
            : undefined
        },
      )
      const placeholders = new Map<string, { mtimeMs: number; url: Promise<string> }>()
      const placeholder = (file: string): Promise<string> => {
        const mtimeMs = statSync(file).mtimeMs
        const cached = placeholders.get(file)
        if (cached && cached.mtimeMs === mtimeMs) return cached.url
        const shown = shownPath(hamur.options.rootDir, file)
        const entry = {
          mtimeMs,
          url: (async () => {
            let data: string
            try {
              data = await new Bun.Image(readFileSync(file)).placeholder()
            } catch (error) {
              const code = (error as { code?: string }).code
              throw new Error(`${shown}: Bun.Image could not decode the file${code ? ` (${code})` : ""}`)
            }
            return data
          })(),
        }
        placeholders.set(file, entry)
        entry.url.catch(() => {
          if (placeholders.get(file) === entry) placeholders.delete(file)
        })
        return entry.url
      }
      build.onLoad({ filter: /.*/, namespace: NAMESPACE }, async (args) => {
        const path = namespaceFile(hamur.options.rootDir, args.path)
        if (path.endsWith("?placeholder"))
          return {
            contents: `export default ${JSON.stringify(await placeholder(path.slice(0, -"?placeholder".length)))};`,
            loader: "js",
          }
        if (!path.endsWith("?meta"))
          return { contents: `export default ${JSON.stringify(await url(path))};`, loader: "js" }
        const file = path.slice(0, -"?meta".length)
        const mtimeMs = statSync(file).mtimeMs
        let cached = metas.get(file)
        if (!cached || cached.mtimeMs !== mtimeMs) {
          cached = {
            mtimeMs,
            header: readImageMeta(readFileSync(file), extname(file).slice(1), shownPath(hamur.options.rootDir, file)),
          }
          metas.set(file, cached)
        }
        return {
          contents: `export default ${JSON.stringify({ src: await url(file), ...cached.header })};`,
          loader: "js",
        }
      })
    },
  }
}

/**
 * Production: `<baseURL><buildAssetsDir><name>-<content hash>.<ext>`, written to the client output by whichever build
 * loads it first. A CSS `url()` file over `build.assetsInlineLimit` bytes gets the same URL; a smaller one stays Bun's
 * `data:` URI.
 */
export function buildAssetUrl(hamur: HamurContext): (file: string) => Promise<string> {
  return async (file) => {
    const bytes = await Bun.file(file).bytes()
    if (hamur.options.build.clientBundle === "inline") return dataURI(file, bytes)
    const fileName = assetName(file, sha256Hex(bytes))
    const target = Bun.file(join(clientOutDir(hamur), fileName))
    if (!(await target.exists())) await Bun.write(target, bytes)
    return `${publicPath(hamur)}${fileName}`
  }
}

/** The `data:` URI of `bytes`, typed by the extension of `file`. */
export function dataURI(file: string, bytes: Uint8Array): string {
  return `data:${Bun.file(file).type};base64,${Buffer.from(bytes).toString("base64")}`
}

/** The `cssUrl` of `assetPlugin`: a file up to `build.assetsInlineLimit` bytes stays Bun's `data:` URI, a larger one gets `url`. */
export function cssAssetUrl(
  hamur: HamurContext,
  url: (file: string) => Promise<string>,
): (file: string) => Promise<string | undefined> {
  const limit = hamur.options.build.assetsInlineLimit
  return async (file) => (limit > 0 && Bun.file(file).size <= limit ? undefined : url(file))
}

export function buildAssetPlugin(hamur: HamurContext): Bun.BunPlugin {
  const emit = buildAssetUrl(hamur)
  return assetPlugin(hamur, "hamur-assets", emit, cssAssetUrl(hamur, emit))
}

/** Dev: `<baseURL><buildAssetsDir><name>-<hash of the path below rootDir>.<ext>`, stable across edits of the file. */
export function devAssetUrl(hamur: HamurContext, file: string): string {
  return `${publicPath(hamur)}${assetName(file, sha256Hex(relative(hamur.options.rootDir, file)))}`
}

const PREPROCESSORS: Record<string, [language: string, library: string]> = {
  scss: ["Sass", "sass"],
  sass: ["Sass", "sass"],
  less: ["Less", "less"],
  styl: ["Stylus", "stylus"],
}

/**
 * Bun has no loader for `.scss`, `.sass`, `.less` or `.styl` and would emit the file as an asset URL. Placed after every
 * module and adapter plugin, it loads only a file none of them loaded, and fails the build instead.
 */
export function preprocessorGuard(): Bun.BunPlugin {
  return {
    name: "hamur-preprocessor-guard",
    setup(build) {
      build.onLoad({ filter: /\.(?:scss|sass|less|styl)$/ }, ({ path }) => {
        const [language, library] = PREPROCESSORS[extname(path).slice(1).toLowerCase()]!
        throw new Error(
          `${language} needs the @hamur/css module: install @hamur/css and ${library} and add "@hamur/css" to modules`,
        )
      })
    },
  }
}

/**
 * Placed after every module and adapter plugin, it refuses a script import without a `type` attribute of a file
 * that is no asset extension, not in `build.assetsInclude`, has no Bun loader and that no earlier plugin resolved: Bun's `file`
 * loader would name it differently in the client and the server bundle.
 */
export function loaderGuard(hamur: HamurContext): Bun.BunPlugin {
  const known = new Set<string>([
    ...ASSET_EXTENSIONS,
    ...hamur.options.build.assetsInclude,
    ...BUN_LOADER_EXTENSIONS,
    "mdx",
    ...Object.keys(PREPROCESSORS),
    ...[hamur.adapter, ...(hamur.islandLibraries ?? [])]
      .flatMap((adapter) => adapter.extensions)
      .map((extension) => extension.slice(1).toLowerCase()),
  ])
  return {
    name: "hamur-loader-guard",
    setup(build) {
      const read = createImportReader()
      build.onResolve(
        { filter: new RegExp(`\\.(?!(?:${[...known].join("|")})$)[A-Za-z0-9]+$`, "i") },
        ({ path, importer, resolveDir, kind, namespace }) => {
          if (!SCRIPT_KINDS.has(kind)) return undefined
          const file = resolveAsset(hamur, path, resolveDir)
          if (!file) return undefined
          const extension = extname(file).slice(1).toLowerCase()
          if (known.has(extension) || read(importer, namespace, path)?.some((use) => use.type !== "file"))
            return undefined
          throw new Error(
            `${importer ? `${shownPath(hamur.options.rootDir, importer)}: ` : ""}${JSON.stringify(path)} has no loader; add ${JSON.stringify(extension)} to build.assetsInclude for its URL, or import it with ?raw or ?url`,
          )
        },
      )
    },
  }
}

const SOURCE = /\.(?:[cm]?[jt]sx?|vue|svelte)$/

/**
 * Bun 1.4.4 bundles a `with { type: "sqlite" }` import for the browser without an error, and the page then fails at run time. A chain
 * check of the client build: it reads the file as written, so no plugin's `onResolve` or `onLoad` has to see the import.
 */
export function sqliteGuardStep(hamur: HamurContext): ChainStep {
  return {
    name: "hamur:sqlite-guard",
    check: true,
    files: SOURCE,
    sees: (path, namespace) => namespace === "file" && SOURCE.test(path) && !path.includes("/node_modules/"),
    code: /["']sqlite["']/,
    transform(_code, { path, source }) {
      for (const [specifier, uses] of importUses(source!)) {
        const use = uses.find((entry) => entry.type === "sqlite")
        if (use)
          throw new Error(
            `${shownPath(hamur.options.rootDir, path)}:${use.line}:${use.column}: ${JSON.stringify(specifier)} cannot be imported with { type: "sqlite" } in code the client bundle reaches; the "sqlite" loader needs target "bun", so open the database in server code`,
          )
      }
      return undefined
    },
  }
}
