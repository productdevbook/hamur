import type { AppHandler } from "./bun.ts"
import { nodeListener } from "./node.ts"

/** The zeabur entry: the default export of `functions/__hamur.func/index.mjs`, a Node function `(req, res)`; it serves no public file and opens no listener. */
export default function serve(handler: AppHandler, options: { maxRequestBodySize?: number } = {}) {
  return nodeListener(handler, { maxRequestBodySize: options.maxRequestBodySize })
}
