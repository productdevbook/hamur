import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises"
import { dirname, join } from "node:path"
import { DiagnosticError, addWatchFile, emitFile, useLogger, type HamurContext } from "hamur/kit"
import { bundleURLs, configuredScripts, type ResolvedScriptsOptions } from "../options.ts"
import type { BundledScript, ScriptRegistryEntry } from "../types.ts"

export type Fetch = (input: string, init: RequestInit) => Promise<Response>

export interface DownloadOptions {
  fetch?: Fetch
  /** Milliseconds for the whole download, redirects and body included. */
  timeout?: number
  /** Bytes. */
  limit?: number
}

export interface BundleOptions extends DownloadOptions {
  cacheDir: string
  emit(file: { name: string; source: Uint8Array }): Promise<string>
  /** `app.crossOrigin` or `"anonymous"` when the file is served from `app.cdnURL`, which is another origin. */
  crossorigin?: "anonymous" | "use-credentials" | undefined
  fallback: boolean
  warn(message: string): void
  /** The `integrity` values the config gives each URL; the downloaded file must match every one. */
  pins?: Record<string, string[]>
  /** The `rewrite` pairs of a proxied entry's URL, applied to the file before its SHA-384 and kept in its row. */
  rewrites?: Record<string, Array<[string, string]>>
}

/** What `setupBundle` fills in `build:before` for `setupRuntime`'s templates. */
export interface BundleState {
  /** `#hamur/scripts/bundled`. */
  table: Record<string, BundledScript>
  /** The bundled URL each `scripts.globals` or `scripts.registry` name loaded at build time, for the run-time warning when the env moved it. */
  sources: Record<string, string>
}

export const DOWNLOAD_LIMIT = 5 * 1024 * 1024
export const DOWNLOAD_TIMEOUT = 30_000
const MAX_REDIRECTS = 5

/** A download that failed for a reason the build reports as `<status>`: an HTTP status, a timeout, a size, a redirect. */
export class DownloadError extends Error {}

/** `<cacheDir>/scripts/<64 hex of SHA-256 of the URL>.js`. */
export const cacheFileOf = (cacheDir: string, url: string): string =>
  join(cacheDir, "scripts", `${new Bun.CryptoHasher("sha256").update(url).digest("hex")}.js`)

/** The `integrity` value of `bytes`: `sha384-<base64>`. */
export const integrityOf = (bytes: Uint8Array): string =>
  `sha384-${new Bun.CryptoHasher("sha384").update(bytes).digest("base64")}`

const ALGORITHMS = ["sha256", "sha384", "sha512"] as const
type Algorithm = (typeof ALGORITHMS)[number]

/** Subresource Integrity's match: one token of the strongest known algorithm is the digest of `bytes`; without a known token, no match. */
export function matchesIntegrity(integrity: string, bytes: Uint8Array): boolean {
  const tokens: Array<{ algorithm: Algorithm; digest: string }> = []
  for (const token of integrity.trim().split(/\s+/)) {
    const dash = token.indexOf("-")
    const algorithm = token.slice(0, dash) as Algorithm
    if (dash > 0 && ALGORITHMS.includes(algorithm))
      tokens.push({ algorithm, digest: token.slice(dash + 1).split("?")[0]! })
  }
  const strongest = tokens.reduce((best, { algorithm }) => Math.max(best, ALGORITHMS.indexOf(algorithm)), -1)
  return tokens.some(
    ({ algorithm, digest }) =>
      ALGORITHMS.indexOf(algorithm) === strongest &&
      new Bun.CryptoHasher(algorithm).update(bytes).digest("base64") === digest,
  )
}

/** Each `from` of `pairs` replaced by its `to`, in order; a file that is not UTF-8 text is kept as it is. */
export function rewriteSource(bytes: Uint8Array, pairs: ReadonlyArray<readonly [string, string]>): Uint8Array {
  let text: string
  try {
    text = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(bytes)
  } catch {
    return bytes
  }
  const rewritten = pairs.reduce((source, [from, to]) => source.replaceAll(from, to), text)
  return rewritten === text ? bytes : new TextEncoder().encode(rewritten)
}

/** `https://plausible.io/js/script.hash.js` → `script-hash`: the last path segment without `.js`, as a file name; `script` when nothing is left. */
export function stemOf(url: string): string {
  const segment = new URL(url).pathname.split("/").filter(Boolean).at(-1) ?? ""
  const stem = segment
    .replace(/\.m?js$/i, "")
    .replace(/[^A-Za-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48)
  return stem || "script"
}

async function readLimited(response: Response, limit: number): Promise<Uint8Array> {
  const tooLarge = () => new DownloadError(`larger than ${limit / 1024 / 1024} MiB`)
  if (Number(response.headers.get("content-length")) > limit) {
    await response.body?.cancel()
    throw tooLarge()
  }
  const reader = response.body?.getReader()
  if (!reader) return new Uint8Array()
  const chunks: Uint8Array[] = []
  let size = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.byteLength
    if (size > limit) {
      await reader.cancel()
      throw tooLarge()
    }
    chunks.push(value)
  }
  const bytes = new Uint8Array(size)
  let offset = 0
  for (const chunk of chunks) {
    bytes.set(chunk, offset)
    offset += chunk.byteLength
  }
  return bytes
}

/** The bytes at `url`, following at most five redirects, each to an https URL, within `timeout` and `limit`. */
export async function downloadScript(
  url: string,
  { fetch = globalThis.fetch, timeout = DOWNLOAD_TIMEOUT, limit = DOWNLOAD_LIMIT }: DownloadOptions = {},
): Promise<Uint8Array> {
  const signal = AbortSignal.timeout(timeout)
  let current = url
  try {
    for (let redirects = 0; ; redirects++) {
      const response = await fetch(current, { redirect: "manual", signal })
      const location = response.status >= 300 && response.status < 400 ? response.headers.get("location") : null
      if (location === null) {
        if (!response.ok) {
          await response.body?.cancel()
          throw new DownloadError(String(response.status))
        }
        if (/^\s*text\/html\b/i.test(response.headers.get("content-type") ?? "")) {
          await response.body?.cancel()
          throw new DownloadError(`${response.status}, an HTML page`)
        }
        const bytes = await readLimited(response, limit)
        if (bytes.byteLength === 0) throw new DownloadError(`${response.status}, an empty body`)
        return bytes
      }
      await response.body?.cancel()
      if (redirects === MAX_REDIRECTS) throw new DownloadError(`more than ${MAX_REDIRECTS} redirects`)
      const next = new URL(location, current)
      if (next.protocol !== "https:") throw new DownloadError(`redirected to ${next.href}, which is not https`)
      current = next.href
    }
  } catch (error) {
    if (error instanceof DownloadError) throw error
    throw new DownloadError(
      signal.aborted ? `timed out after ${timeout / 1000} s` : error instanceof Error ? error.message : String(error),
    )
  }
}

/** Builds may run at once on one cache: a unique temporary file renamed into place, so no build reads a partial file. */
async function writeAtomic(target: string, bytes: Uint8Array): Promise<void> {
  await mkdir(dirname(target), { recursive: true })
  const part = `${target}.${process.pid}.${crypto.randomUUID()}.part`
  try {
    await writeFile(part, bytes)
    await rename(part, target)
  } catch (error) {
    await rm(part, { force: true })
    throw error
  }
}

/** The cached copy of `url`, downloaded and kept on a miss; a copy never expires. */
export async function cachedScript(
  url: string,
  cacheDir: string,
  options: DownloadOptions = {},
): Promise<{ file: string; bytes: Uint8Array }> {
  const file = cacheFileOf(cacheDir, url)
  const cached = await readFile(file).catch(() => undefined)
  if (cached) return { file, bytes: new Uint8Array(cached) }
  const bytes = await downloadScript(url, options)
  await writeAtomic(file, bytes)
  return { file, bytes }
}

/**
 * Downloads each URL once (in parallel), emits each as `<stem>.js`, and returns the table `#hamur/scripts/bundled` in the order of
 * `urls` and the cache files read. A failed download throws, or with `fallback` is left out of the table and warned about. A file that does not
 * match a pinned `integrity` throws, `fallback` or not.
 */
export async function bundleScripts(
  urls: readonly string[],
  options: BundleOptions,
): Promise<{ table: Record<string, BundledScript>; files: string[] }> {
  const results = await Promise.all(
    urls.map(async (url) => {
      try {
        return await cachedScript(url, options.cacheDir, options)
      } catch (error) {
        if (!(error instanceof DownloadError)) throw error
        return error
      }
    }),
  )
  const table: Record<string, BundledScript> = {}
  const files: string[] = []
  for (const [index, url] of urls.entries()) {
    const result = results[index]!
    if (result instanceof DownloadError) {
      if (!options.fallback)
        throw new DiagnosticError(
          "HAMUR_E6305",
          `scripts.bundle ${JSON.stringify(url)}: could not download (${result.message})`,
        )
      options.warn(`could not bundle ${url}: ${result.message}; the remote URL is used`)
      continue
    }
    for (const pin of options.pins?.[url] ?? []) {
      if (!matchesIntegrity(pin, result.bytes))
        throw new DiagnosticError(
          "HAMUR_E6306",
          `scripts.bundle ${JSON.stringify(url)}: the downloaded file does not match the integrity ${JSON.stringify(pin)}`,
        )
    }
    files.push(result.file)
    const rewrite = options.rewrites?.[url]
    const source = rewrite?.length ? rewriteSource(result.bytes, rewrite) : result.bytes
    const src = await options.emit({ name: `${stemOf(url)}.js`, source })
    table[url] = {
      src,
      integrity: integrityOf(source),
      ...(options.crossorigin ? { crossorigin: options.crossorigin } : {}),
      ...(rewrite?.length ? { rewrite } : {}),
    }
  }
  return { table, files }
}

/**
 * Checks `scripts.bundle`'s built-in names at load and the rest after `scripts:registry`; in `build:before`
 * fills `state`, which `setupRuntime`'s templates hold. `hamur dev` bundles nothing.
 * Each cache file is a watch file, which the build cache hashes as an input: a renewed copy is a miss. A proxied entry's copy is
 * rewritten by `rewrites()`, which `setupProxy` fills in `modules:done`.
 */
export function setupBundle(
  options: ResolvedScriptsOptions,
  hamur: HamurContext,
  entries: Record<string, ScriptRegistryEntry>,
  state: BundleState,
  rewrites: () => Record<string, Array<[string, string]>> = () => ({}),
): void {
  if (options.bundle.length === 0) return
  bundleURLs(options, entries, true)
  hamur.hooks.hook("modules:done", () => {
    bundleURLs(options, entries)
  })
  if (hamur.options.dev) return
  hamur.hooks.hook("build:before", async () => {
    const { app, cacheDir } = hamur.options
    const log = useLogger("scripts")
    const configured = configuredScripts(options, entries)
    const pins: Record<string, string[]> = {}
    for (const { src, integrity } of configured) if (integrity) (pins[src] ??= []).push(integrity)
    const { table, files } = await bundleScripts(bundleURLs(options, entries), {
      cacheDir,
      emit: emitFile,
      crossorigin: app.cdnURL ? app.crossOrigin || "anonymous" : undefined,
      fallback: options.bundleFallback,
      warn: (message) => log.warn(message),
      pins,
      rewrites: rewrites(),
    })
    for (const file of files) addWatchFile(file)
    Object.assign(state.table, table)
    for (const { name, src } of configured) if (Object.hasOwn(table, src)) state.sources[name] = src
  })
}
