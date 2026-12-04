import { WARMUP_HEADER } from "../shared/warmup.ts"

const TIMEOUT_MS = 30_000
const CLIENT_SCRIPT = /<script\b[^>]*\bsrc="(\/_bun\/client\/[^"]+)"/

export interface WarmupOptions {
  /** The runner's own server URL. */
  origin: URL
  shell: string
  baseURL: string
  paths: readonly string[]
  /** A restart or shutdown aborts the requests still to come. */
  signal: AbortSignal
  debug(line: string): void
  init?: BunFetchRequestInit
  fetch?: (url: URL, init: BunFetchRequestInit) => Promise<Response>
}

/** The shell, the client entry it names, then each `devServer.warmup` path, one at a time. */
export async function warmup(options: WarmupOptions): Promise<void> {
  const shell = await warm(options, options.shell, true)
  const entry = shell?.match(CLIENT_SCRIPT)?.[1]
  if (entry !== undefined) await warm(options, entry, false)
  const base = options.baseURL.replace(/\/$/, "")
  for (const path of options.paths) await warm(options, base + path, false)
}

async function warm(options: WarmupOptions, path: string, text: boolean): Promise<string | undefined> {
  if (options.signal.aborted) return undefined
  const send = options.fetch ?? ((url, init) => fetch(url, init))
  try {
    const response = await send(new URL(path, options.origin), {
      ...options.init,
      headers: { accept: "text/html", [WARMUP_HEADER]: "1" },
      redirect: "manual",
      signal: AbortSignal.any([options.signal, AbortSignal.timeout(TIMEOUT_MS)]),
    })
    const body = await response.text()
    if (response.status >= 400) options.debug("Warmup " + path + " failed: status " + response.status)
    return response.ok && text ? body : undefined
  } catch (error) {
    if (!options.signal.aborted)
      options.debug("Warmup " + path + " failed: " + (error instanceof Error ? error.message : String(error)))
    return undefined
  }
}
