import { runNodeHandler } from "../presets/node-bridge.ts"
import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E2439, HAMUR_E2440 } from "../shared/diagnostics/texts/server.ts"
import type { IncomingMessage, ServerResponse } from "node:http"
import { declaresMore, readBodyStream, tooLarge } from "./body.ts"
import { eventInternals, type HamurEvent } from "./event.ts"

/** What an Express or Connect handler calls to hand the request on; an argument is an error. */
export type NodeNext = (error?: unknown) => void

/** An Express or Connect handler. */
export type NodeHandler = (req: IncomingMessage, res: ServerResponse, next: NodeNext) => unknown

/** A handler body that runs `handler` over an `IncomingMessage` and a `ServerResponse` made from the event; `undefined` where it called `next()`, so the request goes on from the step the route sits in. */
export function fromNodeHandler(handler: NodeHandler): (event: HamurEvent) => Promise<Response | undefined> {
  if (typeof handler !== "function")
    throw new DiagnosticError(HAMUR_E2439, { got: handler === null ? "null" : typeof handler })
  return async (event) => {
    if (!runNodeHandler) throw new DiagnosticError(HAMUR_E2440, {})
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
    const response = await runNodeHandler(event, handler, {
      address: eventInternals(event).address,
      body: () => readBodyStream(event),
    })
    if (response === undefined) eventInternals(event).passedOn = true
    return response
  }
}
