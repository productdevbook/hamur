import { readFile } from "node:fs/promises"
import { basename, join, relative } from "node:path"
import { payloadFile } from "../app/data.ts"
import { publicSources } from "../kit/assets.ts"
import { buildLogger } from "../log/index.ts"
import { runtimeName } from "../presets/index.ts"
import { buildIdOf } from "../runtime/build-id.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"
import { MANIFEST_FILE } from "../shared/manifest.ts"
import { slashPath } from "../shared/slash-path.ts"
import { slashForm } from "../shared/url.ts"
import { clientPaths, pagePatterns } from "./client-paths.ts"
import type { HamurContext } from "./context.ts"
import { clientOutDir } from "./client.ts"
import { fileAddress, guardedApart } from "./guarded-apart.ts"
import { scanMetadataImages } from "./metadata-images.ts"
import { CODE, excludeMatcher, listFiles } from "./precache-exclude.ts"
import { FALLBACK_FILE, type PrerenderedPage } from "./prerender.ts"
import { assetsBase, assetsPath, publicPath } from "./asset-name.ts"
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

/** Takes from `excluded` each asset that a prerendered page names in its document or payload, which no script of the client needs to show it. */
async function keepNamed(excluded: Map<string, number[]>, files: readonly string[]): Promise<void> {
  const assets = new Set([...excluded.keys()].filter((name) => !CODE.test(name)))
  for (const file of files) {
    if (!assets.size) return
    const text = await readFile(file, "utf8").catch(() => "")
    for (const name of assets)
      if (text.includes(name)) {
        assets.delete(name)
        excluded.delete(name)
      }
  }
}

/** What `precache()` answers an address without a file with: only where a static host answers it with `200.html`. `leftOut` are the public files no list names, which are not pages either. */
async function fallbackOf(
  { options, serverRoutes, routeRules, routes }: HamurContext,
  base: string,
  outDir: string,
  leftOut: string[],
): Promise<ServiceWorkerManifest["fallback"]> {
  if (options.ssr !== false || runtimeName(options.preset) !== "static") return undefined
  const [document, payloads] = await Promise.all(
    [FALLBACK_FILE, "_payloads.json"].map((name) => fileEntry(`${base}/${name}`, join(outDir, name))),
  )
  if (!document) return undefined
  const pages = pagePatterns(routes)
  const {
    server,
    public: files,
    proxy,
    redirect,
    redirectWhen,
    rewrite,
    fallbackProxy,
    caseSensitive,
  } = clientPaths(
    serverRoutes,
    leftOut,
    routeRules,
    options.app.caseSensitive,
    undefined,
    options.server.fallbackProxy !== undefined,
    pages,
  )
  return {
    document,
    ...(payloads ? { payloads } : {}),
    addresses: {
      pages,
      paths: {
        server,
        public: files,
        proxy,
        redirect,
        ...(redirectWhen ? { redirectWhen } : {}),
        ...(rewrite ? { rewrite } : {}),
        ...(fallbackProxy ? { fallbackProxy } : {}),
        ...(caseSensitive === false ? { caseSensitive } : {}),
      },
    },
  }
}

/** The service worker manifest of the finished output without what `serviceWorker.exclude` matches and what an access rule covers that does not cover `sw.js`, read from the files the build wrote; run after the prerender, `writeEmitted` and the inlining. */
export async function serviceWorkerManifest(
  hamur: HamurContext,
  pages: readonly PrerenderedPage[],
): Promise<ServiceWorkerManifest> {
  const { options } = hamur
  const { baseURL } = options.app
  const base = baseURL.replace(/\/+$/, "")
  const outDir = join(options.outputDir, "public")
  const assets = assetsPath(hamur)
  const ownFiles = assetsBase(hamur)
  const buildId = hamur.buildId ?? (await buildIdOf(hamur.manifest))

  const apart = guardedApart(hamur)
  const guarded = (path: string) => apart.path(path, "/sw.js")

  const metadata = new Set(scanMetadataImages(hamur).map((image) => basename(image.url)))
  const documents = pages.filter(
    (page) =>
      page.status === 200 && page.file.endsWith(".html") && !guarded(page.path) && !guarded(fileAddress(page.file)),
  )
  const excluded = new Map(Object.entries(hamur.precacheExclusion?.files ?? {}))
  await keepNamed(
    excluded,
    documents.flatMap((page) => [page.file, payloadFile(page.path)]).map((file) => join(outDir, ...file.split("/"))),
  )
  const hashed = (await listFiles(clientOutDir(hamur))).filter(
    (rel) =>
      !rel.endsWith(".map") &&
      !metadata.has(basename(rel)) &&
      !excluded.has(rel) &&
      !guarded(fileAddress(`${assets}${rel}`)),
  )
  const immutable = found(
    await Promise.all(
      hashed.map((rel) => fileEntry(`${publicPath(hamur)}${rel}`, join(clientOutDir(hamur), ...rel.split("/")))),
    ),
  )

  const match = excludeMatcher(hamur)
  const effective = new Set([...excluded.values()].flat())
  const sources: string[] = []
  const leftOut: string[] = []
  for (const [path, { file }] of await publicSources(hamur)) {
    const globs = file === undefined ? [] : match(slashPath(relative(options.rootDir, file)))
    for (const index of globs) effective.add(index)
    if (globs.length) leftOut.push(path)
    if (
      !globs.length &&
      !(assets && path.startsWith(`/${assets}`)) &&
      !path.startsWith("/.well-known/") &&
      path !== "/sw.js" &&
      !guarded(fileAddress(path))
    )
      sources.push(path)
  }
  for (const [index, glob] of options.serviceWorker.exclude.entries())
    if (!effective.has(index)) {
      const source = hamur.precacheExclusion?.matched[index]
      const reason =
        source === undefined
          ? "matches no file of the client build or public/"
          : `leaves nothing out: the app reaches no file of the build only through what it matches, such as ${source}`
      buildLogger("hamur").warn(
        diagnostic("HAMUR_W1497", diagnostic("HAMUR_W1497", { index, glob: JSON.stringify(glob), reason })),
      )
    }
  const staticOutput = runtimeName(options.preset) === "static"
  const listsManifest = options.app.manifest && !guarded(`/${MANIFEST_FILE}`)
  const manifestEntry = listsManifest
    ? await fileEntry(`${base}/${MANIFEST_FILE}`, join(outDir, MANIFEST_FILE))
    : undefined
  const publicFiles = found([
    ...(await Promise.all(
      sources.map((path) => fileEntry(`${base}${path}`, join(outDir, ...path.slice(1).split("/")))),
    )),
    manifestEntry,
  ])
  const webManifest = listsManifest && !staticOutput && !manifestEntry ? `${base}/${MANIFEST_FILE}` : undefined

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
            ...(guarded(fileAddress(payload))
              ? []
              : [fileEntry(`${base}/${payload}`, join(outDir, ...payload.split("/")))]),
          ]
        }),
      )
    ).flat(),
  )

  const fallback = await fallbackOf(hamur, base, outDir, leftOut)

  const revision = digest(
    buildId,
    ...[...immutable, ...publicFiles, ...prerendered, ...found([fallback?.document, fallback?.payloads])].flatMap(
      (file) => ["\0", file.url, "\0", file.revision],
    ),
  )
  return {
    buildId,
    baseURL,
    revision,
    immutable,
    publicFiles,
    prerendered,
    ...(fallback ? { fallback } : {}),
    ...(staticOutput ? { staticOutput } : {}),
    ...(webManifest ? { webManifest } : {}),
    ...(ownFiles ? { assets: ownFiles } : {}),
  }
}
