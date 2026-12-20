import { readdir, readFile } from "node:fs/promises"
import { basename, join, relative, sep } from "node:path"
import { payloadFile } from "../app/data.ts"
import { publicSources } from "../kit/assets.ts"
import { runtimeName } from "../presets/index.ts"
import { buildIdOf } from "../runtime/build-id.ts"
import { slashForm } from "../shared/url.ts"
import { clientPaths, pagePatterns } from "./client-paths.ts"
import type { HamurContext } from "./context.ts"
import { clientOutDir } from "./client.ts"
import { scanMetadataImages } from "./metadata-images.ts"
import { FALLBACK_FILE, type PrerenderedPage } from "./prerender.ts"
import { assetsPath, publicPath } from "./shared.ts"
import type { ServiceWorkerFile, ServiceWorkerManifest } from "./service-worker-types.ts"

function digest(...parts: Array<string | Uint8Array>): string {
  const hasher = new Bun.CryptoHasher("sha256")
  for (const part of parts) hasher.update(part)
  return hasher.digest("hex").slice(0, 16)
}

async function listFiles(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { recursive: true, withFileTypes: true }).catch(() => [])
  return entries
    .filter((entry) => entry.isFile())
    .map((entry) => relative(dir, join(entry.parentPath, entry.name)).split(sep).join("/"))
    .toSorted()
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

/** What `precache()` answers an address without a file with: only where a static host answers it with `200.html`. */
async function fallbackOf(
  { options, serverRoutes, routeRules, routes }: HamurContext,
  base: string,
  outDir: string,
): Promise<ServiceWorkerManifest["fallback"]> {
  if (options.ssr !== false || runtimeName(options.preset) !== "static") return undefined
  const [document, payloads] = await Promise.all(
    [FALLBACK_FILE, "_payloads.json"].map((name) => fileEntry(`${base}/${name}`, join(outDir, name))),
  )
  if (!document) return undefined
  const pages = pagePatterns(routes)
  const { server, proxy, redirect, redirectWhen, rewrite, fallbackProxy } = clientPaths(
    serverRoutes,
    [],
    routeRules,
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
        public: [],
        proxy,
        redirect,
        ...(redirectWhen ? { redirectWhen } : {}),
        ...(rewrite ? { rewrite } : {}),
        ...(fallbackProxy ? { fallbackProxy } : {}),
      },
      caseSensitive: options.app.caseSensitive,
    },
  }
}

/** The service worker manifest of the finished output, read from the files the build wrote; run after the prerender, `writeEmitted` and the inlining. */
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
  const hashed = (await listFiles(clientOutDir(hamur))).filter(
    (rel) => !rel.endsWith(".map") && !metadata.has(basename(rel)),
  )
  const immutable = found(
    await Promise.all(
      hashed.map((rel) => fileEntry(`${publicPath(hamur)}${rel}`, join(clientOutDir(hamur), ...rel.split("/")))),
    ),
  )

  const sources = [...(await publicSources(hamur)).keys()].filter(
    (path) => !(assets && path.startsWith(`/${assets}`)) && !path.startsWith("/.well-known/") && path !== "/sw.js",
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

  const fallback = await fallbackOf(hamur, base, outDir)

  const revision = digest(
    buildId,
    ...[...immutable, ...publicFiles, ...prerendered, ...found([fallback?.document, fallback?.payloads])].flatMap(
      (file) => ["\0", file.url, "\0", file.revision],
    ),
  )
  return { buildId, baseURL, revision, immutable, publicFiles, prerendered, ...(fallback ? { fallback } : {}) }
}
