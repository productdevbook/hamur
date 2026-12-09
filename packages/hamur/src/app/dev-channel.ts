import { devEventMessage, devEventNameProblem, type DevEventData } from "../shared/dev-channel.ts"
import { appGlobal } from "../shared/app-id.ts"
import { DiagnosticError } from "../shared/diagnostic-link.ts"

declare global {
  interface ImportMeta {
    /** Set by the build's `define`; `undefined` under Bun's dev bundler. */
    readonly dev?: boolean
  }
}

interface PageChannel {
  listeners: Map<string, Set<(data: unknown) => void>>
  send(text: string): void
}

const pageChannel = (): PageChannel | undefined =>
  (globalThis as unknown as Record<string, PageChannel | undefined>)[appGlobal("DevChannel")]

/** Calls `handler` with the data of each `event` a module sends from `hamur dev`; returns the function that stops it. Does nothing in a production build. */
export function onDevEvent<K extends string>(event: K, handler: (data: DevEventData<K>) => void): () => void {
  if (import.meta.dev === false) return () => {}
  const problem = devEventNameProblem(event)
  if (problem) throw new DiagnosticError("HAMUR_E3022", problem)
  const listeners = pageChannel()?.listeners
  if (!listeners) return () => {}
  const set = listeners.get(event) ?? new Set()
  listeners.set(event, set)
  const listener = handler as (data: unknown) => void
  set.add(listener)
  return () => void set.delete(listener)
}

/** Sends `data` to the handlers a module registered with `useDevChannel().on(event, …)`. Does nothing in a production build. */
export function sendDevEvent<K extends string>(event: K, data: DevEventData<K>): void {
  if (import.meta.dev === false) return
  const problem = devEventNameProblem(event)
  if (problem) throw new DiagnosticError("HAMUR_E3022", problem)
  const message = devEventMessage(event, data)
  if ("problem" in message)
    throw new DiagnosticError(
      "HAMUR_E3022",
      `sendDevEvent(${JSON.stringify(event)}): data is not JSON (${message.problem})`,
    )
  pageChannel()?.send(message.text)
}
