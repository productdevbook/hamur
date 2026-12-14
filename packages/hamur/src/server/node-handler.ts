import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E2439 } from "../shared/diagnostics/server/HAMUR_E2439.ts"
import { HAMUR_E2440 } from "../shared/diagnostics/server/HAMUR_E2440.ts"
import type { IncomingMessage, ServerResponse } from "node:http"
import { declaresMore, tooLarge } from "./body.ts"
import { eventInternals, type HamurEvent } from "./event.ts"

/** What an Express or Connect handler calls to hand the request on; an argument is an error. */
export type NodeNext = (error?: unknown) => void

/** An Express or Connect handler. */
export type NodeHandler = (req: IncomingMessage, res: ServerResponse, next: NodeNext) => unknown

/** The part of the node bridge a preset registers; `undefined` from it means the handler called `next()`. */
export type NodeBridge = (event: HamurEvent, handler: NodeHandler) => Promise<Response | undefined>

let bridge: NodeBridge | undefined

/** Called by the bun and node preset entries, whose bundles may import `node:http`; a Workers bundle never registers one. */
export function registerNodeBridge(run: NodeBridge): void {
  bridge = run
}

/** A handler body that runs `handler` over an `IncomingMessage` and a `ServerResponse` made from the event; `undefined` where it called `next()`, so the request goes on from the step the route sits in. */
export function fromNodeHandler(handler: NodeHandler): (event: HamurEvent) => Promise<Response | undefined> {
  if (typeof handler !== "function")
    throw new DiagnosticError(HAMUR_E2439, { got: handler === null ? "null" : typeof handler })
  return async (event) => {
    if (!bridge) throw new DiagnosticError(HAMUR_E2440, {})
    const { request } = event
    if (
      request.body !== null &&
      request.method !== "GET" &&
      request.method !== "HEAD" &&
      declaresMore(event, eventInternals(event).maxBodySize)
    ) {
      void request.body.cancel().catch(() => {})
      throw tooLarge()
    }
    const response = await bridge(event, handler)
    if (response === undefined) eventInternals(event).passedOn = true
    return response
  }
}
