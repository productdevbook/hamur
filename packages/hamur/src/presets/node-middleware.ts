import type { IncomingMessage, ServerResponse } from "node:http"
import type { AppHandler } from "./bun.ts"
import { nodeListener } from "./node.ts"

export type NextFunction = (error?: unknown) => void

export interface MiddlewareOptions {
  /** Call `next()` where nothing matched instead of answering the 404 page. */
  fallthrough?: boolean
}

/** The node-middleware preset entry: named exports only; it opens no listener, the host does. */
export default function serve(handler: AppHandler, options: { maxRequestBodySize?: number } = {}) {
  const { maxRequestBodySize } = options
  const listener = nodeListener(handler, { maxRequestBodySize })
  return {
    handler: (req: IncomingMessage, res: ServerResponse, _next?: NextFunction): Promise<void> => listener(req, res),
    fetch: (request: Request): Promise<Response> => handler.fetch(request),
    close: async (): Promise<void> => {
      await handler.close?.()
    },
    middleware:
      ({ fallthrough = false }: MiddlewareOptions = {}) =>
      (req: IncomingMessage, res: ServerResponse, next?: NextFunction): Promise<void> =>
        fallthrough && next
          ? nodeListener(handler, { maxRequestBodySize, fallthrough: () => next() })(req, res)
          : listener(req, res),
  }
}
