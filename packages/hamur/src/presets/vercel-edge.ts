import type { AppHandler } from "./bun.ts"

interface VercelEdgeContext {
  waitUntil?(promise: Promise<unknown>): void
}

/** The entry of `vercel.runtime: "edge"`: an Edge Function `(request, context) => Response` with `fetch` for prerender and imports; the address is the first `x-real-ip` value. It imports no `node:` module. */
export default function serve(handler: AppHandler) {
  const fetch = (request: Request, context?: VercelEdgeContext) =>
    handler.fetch(request, {
      waitUntil: context?.waitUntil ? (promise) => context.waitUntil!(promise) : undefined,
      address: request.headers.get("x-real-ip")?.split(",")[0]?.trim() || undefined,
    })
  return Object.assign(fetch, { fetch })
}
