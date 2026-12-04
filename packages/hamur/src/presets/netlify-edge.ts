import type { AppHandler } from "./bun.ts"

interface NetlifyEdgeContext {
  waitUntil?(promise: Promise<unknown>): void
  ip?: string
}

/** The netlify-edge preset entry: an Edge Function `(request, context) => Response` with `fetch` for prerender and imports; `context.ip` is the client address. It imports no `node:` module. */
export default function serve(handler: AppHandler) {
  const fetch = (request: Request, context?: NetlifyEdgeContext) =>
    handler.fetch(request, {
      waitUntil: context?.waitUntil ? (promise) => context.waitUntil!(promise) : undefined,
      address: context?.ip,
    })
  return Object.assign(fetch, { fetch })
}
