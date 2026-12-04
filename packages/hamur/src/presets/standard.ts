import type { AppHandler } from "./bun.ts"

export interface StandardContext {
  waitUntil?(promise: Promise<unknown>): void
}

/** The standard preset entry: `{ fetch(request, ctx?) }` and nothing else; it opens no listener and serves no public file. */
export default function serve(handler: AppHandler) {
  return {
    fetch: (request: Request, ctx?: StandardContext): Promise<Response> =>
      handler.fetch(request, { waitUntil: ctx?.waitUntil ? (promise) => ctx.waitUntil!(promise) : undefined }),
  }
}
