import { diagnostic, DiagnosticError } from "../shared/diagnostics/index.ts"
import { readdir, readFile, rm, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { shownPath } from "../config/errors.ts"
import { escapeHtml } from "../shared/escape.ts"
import { shiftMappings } from "../shared/sourcemap.ts"
import { fileHash } from "./assets.ts"
import { applyEdits, editShifts, WORKER_PLACEHOLDER, withoutTrailer, type Edit } from "./chunks.ts"
import type { HamurContext, Manifest } from "./context.ts"
import { CLIENT_ENTRY_INPUT, noVirtualOutput } from "./manifest.ts"
import { fromRealPath } from "./paths.ts"
import { assetsPath, publicPath } from "./asset-name.ts"
import { urlWorkerFiles } from "./workers.ts"

/** `"single"` and `"inline"` build `#hamur/client-entry` alone with `splitting: false`, so every route is in its one file. */
export function bundlesOnce(hamur: HamurContext): boolean {
  const bundle = hamur.options.build.clientBundle
  return bundle === "single" || bundle === "inline"
}

export function islandsBundleError(hamur: HamurContext): DiagnosticError {
  return new DiagnosticError(
    "HAMUR_E1440",
    diagnostic("HAMUR_E1440", { mode: JSON.stringify(hamur.options.build.clientBundle) }),
  )
}

function entryOutput(metafile: Bun.BuildMetafile): string {
  const path = Object.keys(metafile.outputs).find(
    (key) => key.endsWith(".js") && metafile.outputs[key]!.entryPoint === CLIENT_ENTRY_INPUT,
  )
  if (!path) throw new Error(noVirtualOutput(metafile, CLIENT_ENTRY_INPUT))
  return path
}

/** A worker in the URL form is a script of its own, so the one file cannot hold it; `?worker&inline` folds its text in. */
export async function checkBundleWorkers(
  hamur: HamurContext,
  metafile: Bun.BuildMetafile,
  outdir: string,
): Promise<void> {
  const code = await readFile(join(outdir, entryOutput(metafile).replace(/^\.\//, "")), "utf8")
  const [file] = urlWorkerFiles(hamur, code)
  if (file === undefined) return
  const shown = shownPath(hamur.options.rootDir, fromRealPath([hamur.options.rootDir])(file))
  throw new DiagnosticError(
    "HAMUR_E1439",
    diagnostic("HAMUR_E1439", { mode: JSON.stringify(hamur.options.build.clientBundle), shown }),
  )
}

interface SourceMapFile {
  file?: string
  mappings: string
}

/** Renames the one client JS file to `<16 hex>.js` over its text, after the worker placeholders are filled in. */
export async function hashSingleBundle(
  hamur: HamurContext,
  metafile: Bun.BuildMetafile,
  {
    outdir,
    sourcemap,
    workers,
  }: { outdir: string; sourcemap: Bun.BuildConfig["sourcemap"]; workers: ReadonlyMap<string, string> },
): Promise<void> {
  const base = publicPath(hamur)
  const path = entryOutput(metafile)
  const name = path.replace(/^\.\//, "")
  const file = join(outdir, name)
  const code = await readFile(file, "utf8")
  const edits: Edit[] = [...code.matchAll(WORKER_PLACEHOLDER)].map((found) => {
    const url = workers.get(found[2]!)
    if (url === undefined)
      throw new Error(`The client chunk ${name} holds the placeholder of a worker that was not built (${found[2]}).`)
    return { start: found.index, end: found.index + found[0].length, text: JSON.stringify(url) }
  })
  const maps = sourcemap === "linked" || sourcemap === "external"
  const body = maps ? withoutTrailer(applyEdits(code, edits)) : applyEdits(code, edits)
  const renamed = `${fileHash(body, hamur.options.build.hashSalt)}.js`
  let map = maps
    ? await readFile(`${file}.map`, "utf8").then(
        (text) => JSON.parse(text) as SourceMapFile,
        () => undefined,
      )
    : undefined
  if (map)
    map = {
      ...map,
      mappings: shiftMappings(map.mappings, editShifts(code, edits)),
      ...(map.file !== undefined ? { file: renamed } : {}),
    }
  const text =
    map && sourcemap === "linked" ? `${body.replace(/\n*$/, "\n")}//# sourceMappingURL=${base}${renamed}.map\n` : body
  await Promise.all([rm(file, { force: true }), rm(`${file}.map`, { force: true })])
  await Promise.all([
    writeFile(join(outdir, renamed), text),
    ...(map ? [writeFile(join(outdir, `${renamed}.map`), JSON.stringify(map))] : []),
  ])
  const outputs: Bun.BuildMetafile["outputs"] = {}
  for (const [key, meta] of Object.entries(metafile.outputs)) {
    outputs[key === path ? `./${renamed}` : key] = {
      ...meta,
      ...(key === path ? { bytes: Buffer.byteLength(text) } : {}),
      imports: meta.imports.map((dependency) =>
        dependency.path === path ? { ...dependency, path: `./${renamed}` } : dependency,
      ),
    }
  }
  metafile.outputs = outputs
}

/** The entry and its one stylesheet, the global CSS of every document; no route lists a file of its own. */
export function singleManifest(hamur: HamurContext, metafile: Bun.BuildMetafile): Manifest {
  const base = publicPath(hamur)
  const url = (path: string) => `${base}${path.replace(/^\.\//, "")}`
  const path = entryOutput(metafile)
  const bundle = metafile.outputs[path]!.cssBundle
  const css = (bundle ? [bundle] : Object.keys(metafile.outputs).filter((key) => key.endsWith(".css"))).map(url)
  return { publicPath: base, entry: url(path), css, app: { js: [], css }, routes: {} }
}

// An HTML parser ends a script at `</script` and enters its escaped state at `<!--`, whatever the JavaScript around them means.
const scriptText = (code: string) => code.replace(/<(\/script|!--)/gi, "<\\$1")

const literal = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")

/**
 * After the prerender, writes the client entry into every document as an inline module script, drops its
 * `modulepreload` link and deletes the files under `app.buildAssetsDir`, whose stylesheet the documents already inline.
 */
export async function inlineDocuments(hamur: HamurContext): Promise<void> {
  const manifest = hamur.manifest!
  const base = publicPath(hamur)
  const publicDir = join(hamur.options.outputDir, "public")
  const outdir = assetsPath(hamur) ? join(publicDir, assetsPath(hamur)) : publicDir
  const script = scriptText(await readFile(join(outdir, manifest.entry.slice(base.length)), "utf8"))
  const entry = literal(escapeHtml(manifest.entry))
  const preload = new RegExp(`<link rel="modulepreload" href="${entry}"[^>]*>`, "g")
  const tag = new RegExp(`<script type="module" src="${entry}"([^>]*)></script>`, "g")
  const names = (await readdir(publicDir, { recursive: true })).filter((name) => name.endsWith(".html")).sort()
  for (const name of names) {
    const file = join(publicDir, name)
    const html = await readFile(file, "utf8")
    if (!html.includes(manifest.entry)) continue
    const nonce = (attributes: string) => / nonce="[^"]*"/.exec(attributes)?.[0] ?? ""
    await writeFile(
      file,
      html
        .replace(preload, "")
        .replace(tag, (_, attributes: string) => `<script type="module"${nonce(attributes)}>${script}</script>`),
    )
  }
  await Promise.all(
    [manifest.entry, ...manifest.css].map((url) => rm(join(outdir, url.slice(base.length)), { force: true })),
  )
  if (outdir === publicDir) return
  const left = (await readdir(outdir, { recursive: true, withFileTypes: true })).filter((found) => found.isFile())
  if (left.length) {
    const shown = left
      .map((found) =>
        join(found.parentPath, found.name)
          .slice(publicDir.length + 1)
          .split("\\")
          .join("/"),
      )
      .sort()
    throw new DiagnosticError(
      "HAMUR_E1474",
      diagnostic("HAMUR_E1474", { dir: hamur.options.app.buildAssetsDir, files: shown.join(", ") }),
    )
  }
  await rm(outdir, { recursive: true, force: true })
}
