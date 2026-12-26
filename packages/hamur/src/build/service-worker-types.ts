import { join } from "node:path"
import type { PageAddresses } from "../app/service-worker-pages.ts"
import { assetsBase } from "./asset-name.ts"
import type { HamurContext } from "./context.ts"
import { SERVICE_WORKER_MODULE } from "../scan/service-worker.ts"

const NAMESPACE = "hamur-service-worker"
const PRECACHE = join(import.meta.dir, "../app/service-worker-precache.ts")
const PAGES = join(import.meta.dir, "../app/service-worker-pages.ts")

/** One file the build wrote, by the URL a document requests it with. */
export interface ServiceWorkerFile {
  url: string
  revision: string
  size: number
}

/** What `#hamur/service-worker` exports. */
export interface ServiceWorkerManifest {
  buildId: string
  baseURL: string
  revision: string
  immutable: ServiceWorkerFile[]
  publicFiles: ServiceWorkerFile[]
  prerendered: ServiceWorkerFile[]
  /** `200.html` of a static build with `ssr: false`, its `_payloads.json` and the addresses it answers, for `precache()` alone: the module does not export it. */
  fallback?: { document: ServiceWorkerFile; payloads?: ServiceWorkerFile; addresses: PageAddresses }
  /** A static preset: every document its host answers is a listed file or the fallback, so a query changes none of them. For `precache()` alone. */
  staticOutput?: true
  /** The URL of `app.manifest`'s answer on a server preset, which no list can hold. For `precache()` alone. */
  webManifest?: string
  /** `<baseURL><app.buildAssetsDir>`, absent when the directory is the root. For `precache()` alone. */
  assets?: string
}

/** The types of `.hamur/types-sw/service-worker.d.ts`. */
export const SERVICE_WORKER_DECLARATION = `declare module "${SERVICE_WORKER_MODULE}" {
  /** One file the build wrote: its URL as the document requests it, 16 hex of SHA-256 of its bytes, its size in bytes. */
  export interface ServiceWorkerFile { url: string; revision: string; size: number }
  export const buildId: string;
  export const baseURL: string;
  /** 16 hex of SHA-256 over \`buildId\` and every listed file's \`url\` and \`revision\`, and those of the \`200.html\` and the \`_payloads.json\` of a static build with \`ssr: false\`; changes when any of them changes. */
  export const revision: string;
  export const immutable: readonly ServiceWorkerFile[];
  export const publicFiles: readonly ServiceWorkerFile[];
  export const prerendered: readonly ServiceWorkerFile[];
  /** Adds the \`install\`, \`activate\`, \`message\` and \`fetch\` listeners of the generated worker; files over \`maxFileSize\` bytes (default 2 MiB) are not precached, and the answers cache keeps at most \`maxAnswers\` answers (default 50). */
  export function precache(options?: { maxFileSize?: number; maxAnswers?: number }): void;
}
`

/** `hamur dev` caches nothing, so the lists are empty and the revision is `"dev"`. */
export function devServiceWorkerManifest(hamur: HamurContext): ServiceWorkerManifest {
  const assets = assetsBase(hamur)
  return {
    buildId: "dev",
    baseURL: hamur.options.app.baseURL,
    revision: "dev",
    immutable: [],
    publicFiles: [],
    prerendered: [],
    ...(assets ? { assets } : {}),
  }
}

export function serviceWorkerModuleSource(manifest: ServiceWorkerManifest): string {
  const {
    buildId,
    baseURL,
    revision,
    immutable,
    publicFiles,
    prerendered,
    fallback,
    staticOutput,
    webManifest,
    assets,
  } = manifest
  const shell =
    fallback &&
    `{ url: ${JSON.stringify(fallback.document.url)}, ${fallback.payloads ? `payloads: ${JSON.stringify(fallback.payloads.url)}, ` : ""}answers: createPageTest(${JSON.stringify(fallback.addresses)}, baseURL) }`
  return [
    `import { createPrecache } from ${JSON.stringify(PRECACHE)};`,
    ...(shell ? [`import { createPageTest } from ${JSON.stringify(PAGES)};`] : []),
    `export const buildId = ${JSON.stringify(buildId)};`,
    `export const baseURL = ${JSON.stringify(baseURL)};`,
    `export const revision = ${JSON.stringify(revision)};`,
    `export const immutable = ${JSON.stringify(immutable)};`,
    `export const publicFiles = ${JSON.stringify(publicFiles)};`,
    `export const prerendered = ${JSON.stringify(prerendered)};`,
    `export const precache = (options) => createPrecache(self, { buildId, baseURL, revision, immutable, publicFiles, prerendered${shell ? `, fallback: ${shell}` : ""}${staticOutput ? ", staticOutput: true" : ""}${webManifest ? `, webManifest: ${JSON.stringify(webManifest)}` : ""}${assets ? `, assets: ${JSON.stringify(assets)}` : ""} })(options);`,
    "",
  ].join("\n")
}

/** Resolves `#hamur/service-worker` in the worker build only; the client and server builds refuse it (the import guard). */
export function serviceWorkerModulePlugin(manifest: ServiceWorkerManifest): Bun.BunPlugin {
  return {
    name: "hamur-service-worker-module",
    setup(build) {
      build.onResolve({ filter: /^#hamur\/service-worker$/ }, () => ({
        path: SERVICE_WORKER_MODULE,
        namespace: NAMESPACE,
      }))
      build.onLoad({ filter: /.*/, namespace: NAMESPACE }, () => ({
        contents: serviceWorkerModuleSource(manifest),
        loader: "js",
      }))
    },
  }
}
