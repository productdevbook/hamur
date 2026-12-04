import { readAsset, useLogger } from "hamur/server"
import type { RuntimeRaster } from "./job.ts"
import { createWebViewPool, NoChromeError, type Serve, type WebViewOptions, type WebViewPool } from "./webview.ts"

export const NO_CHROME_AT_RUN_TIME =
  "[og-image] no Chrome found for Bun.WebView (set BUN_CHROME_PATH); run-time images are SVG"

export interface WebViewRasterOptions extends WebViewOptions {
  warn?: (message: string) => void
  /** Reads a public file by its URL path; it may need the request's context, which Chrome's callbacks do not carry. */
  read?: (path: string) => Promise<Response | undefined>
}

/**
 * `read` called from a loop started in the caller's async context, so a call made from a callback outside it (Chrome's
 * `Fetch.requestPaused`) still runs inside it; `stop` ends the loop.
 */
export function inCallerContext(read: (path: string) => Promise<Response | undefined>): { serve: Serve; stop(): void } {
  const queue: Array<{ path: string; resolve(value: Response | undefined): void; reject(error: unknown): void }> = []
  let wake: (() => void) | undefined
  let stopped = false
  void (async () => {
    while (!stopped) {
      const next = queue.shift()
      if (!next) {
        await new Promise<void>((resolve) => (wake = resolve))
        continue
      }
      read(next.path).then(next.resolve, next.reject)
    }
    for (const left of queue.splice(0)) left.resolve(undefined)
  })()
  return {
    serve: (path) =>
      new Promise((resolve, reject) => {
        if (stopped) return resolve(undefined)
        queue.push({ path, resolve, reject })
        wake?.()
      }),
    stop() {
      stopped = true
      wake?.()
    },
  }
}

/**
 * Images rendered per request by `Bun.WebView`, their URLs answered from the public files (from the dev server in `hamur dev`).
 * Without Chrome the route answers SVG, logged once, and Chrome is not looked for again; any other error fails the request.
 */
export function webViewRaster(dev: boolean, options: WebViewRasterOptions = {}): RuntimeRaster {
  const { warn = (message: string) => useLogger().warn(message), read = readAsset, ...poolOptions } = options
  let pool: WebViewPool | undefined
  let missing = false
  return async (job, request) => {
    if (missing) return undefined
    pool ??= createWebViewPool(poolOptions)
    const reader = dev
      ? { serve: (path: string) => fetch(new URL(path, request.origin)), stop() {} }
      : inCallerContext(read)
    try {
      return await pool.render(job, reader.serve)
    } catch (error) {
      if (!(error instanceof NoChromeError)) throw error
      if (!missing) warn(NO_CHROME_AT_RUN_TIME)
      missing = true
      return undefined
    } finally {
      reader.stop()
    }
  }
}
