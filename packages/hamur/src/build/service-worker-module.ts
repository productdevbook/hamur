import { readFile } from "node:fs/promises"
import { basename, join, relative } from "node:path"
import { payloadFile } from "../app/data.ts"
import { publicSources } from "../kit/assets.ts"
import { buildLogger } from "../log/index.ts"
import { buildIdOf } from "../runtime/build-id.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"
import { slashPath } from "../shared/slash-path.ts"
import { slashForm } from "../shared/url.ts"
import type { HamurContext } from "./context.ts"
import { clientOutDir } from "./client.ts"
import { scanMetadataImages } from "./metadata-images.ts"
import { excludeMatcher, listFiles } from "./precache-exclude.ts"
import type { PrerenderedPage } from "./prerender.ts"
import { assetsPath, publicPath } from "./shared.ts"
import type { ServiceWorkerFile, ServiceWorkerManifest } from "./service-worker-types.ts"

function digest(...parts: Array<string | Uint8Array>): string {
  const hasher = new Bun.CryptoHasher("sha256")
  for (const part of parts) hasher.update(part)
  return hasher.digest("hex").slice(0, 16)
}

async function fileEntry(url: string, file: string): Promise<ServiceWorkerFile | undefined> {
  let bytes: Uint8Array
  try {
    bytes = await readFile(file)
  } catch {
    return undefined
  }
  return { url, revision: digest(bytes), size: bytes.length }
}

const found = (files: Array<ServiceWorkerFile | undefined>): ServiceWorkerFile[] =>
  files
    .filter((file): file is ServiceWorkerFile => file !== undefined)
    .toSorted((a, b) => (a.url < b.url ? -1 : a.url > b.url ? 1 : 0))

/** The service worker manifest of the finished output without what `serviceWorker.exclude` matches, read from the files the build wrote; run after the prerender, `writeEmitted` and the inlining. */
export async function serviceWorkerManifest(
  hamur: HamurContext,
  pages: readonly PrerenderedPage[],
): Promise<ServiceWorkerManifest> {
  const { options } = hamur
  const { baseURL } = options.app
  const base = baseURL.replace(/\/+$/, "")
  const outDir = join(options.outputDir, "public")
  const assets = assetsPath(hamur)
  const buildId = hamur.buildId ?? (await buildIdOf(hamur.manifest))

  const metadata = new Set(scanMetadataImages(hamur).map((image) => basename(image.url)))
  const excluded = new Set(hamur.precacheExclusion?.files)
  const hashed = (await listFiles(clientOutDir(hamur))).filter(
    (rel) => !rel.endsWith(".map") && !metadata.has(basename(rel)) && !excluded.has(rel),
  )
  const immutable = found(
    await Promise.all(
      hashed.map((rel) => fileEntry(`${publicPath(hamur)}${rel}`, join(clientOutDir(hamur), ...rel.split("/")))),
    ),
  )

  const match = excludeMatcher(hamur)
  const matched = new Set(hamur.precacheExclusion?.matched)
  const sources: string[] = []
  for (const [path, { file }] of await publicSources(hamur)) {
    const globs = file === undefined ? [] : match(slashPath(relative(options.rootDir, file)))
    for (const index of globs) matched.add(index)
    if (
      !globs.length &&
      !(assets && path.startsWith(`/${assets}`)) &&
      !path.startsWith("/.well-known/") &&
      path !== "/sw.js"
    )
      sources.push(path)
  }
  for (const [index, glob] of options.serviceWorker.exclude.entries())
    if (!matched.has(index))
      buildLogger("hamur").warn(
        diagnostic("HAMUR_W1493", diagnostic("HAMUR_W1493", { index, glob: JSON.stringify(glob) })),
      )
  const publicFiles = found(
    await Promise.all(sources.map((path) => fileEntry(`${base}${path}`, join(outDir, ...path.slice(1).split("/"))))),
  )

  const documents = pages.filter((page) => page.status === 200 && page.file.endsWith(".html"))
  const prerendered = found(
    (
      await Promise.all(
        documents.flatMap((page) => {
          const full = `${base}${page.path}`
          const payload = payloadFile(page.path)
          return [
            fileEntry(
              options.app.trailingSlash === "always" ? (slashForm(full, baseURL) ?? full) : full,
              join(outDir, ...page.file.split("/")),
            ),
            fileEntry(`${base}/${payload}`, join(outDir, ...payload.split("/"))),
          ]
        }),
      )
    ).flat(),
  )

  const revision = digest(
    buildId,
    ...[...immutable, ...publicFiles, ...prerendered].flatMap((file) => ["\0", file.url, "\0", file.revision]),
  )
  return { buildId, baseURL, revision, immutable, publicFiles, prerendered }
}
