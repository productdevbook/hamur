import type { AppHandler } from "./bun.ts"

/** `{ port, fetch }`: the static preset entry, imported in process for prerender. */
export default function serve(handler: AppHandler) {
  return { port: Number(globalThis.process?.env?.PORT) || 3000, fetch: (request: Request) => handler.fetch(request) }
}
