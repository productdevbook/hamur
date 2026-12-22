import { checkedStatus } from "../shared/status.ts"
import type { AppContext } from "./app.ts"
import { documentHeaders } from "../shared/document-headers.ts"
import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E3056 } from "../shared/diagnostics/client/HAMUR_E3056.ts"

const sealed = new WeakMap<AppContext, (message: string) => void>()

/** The handler calls it when the document's headers are final; a later write is ignored and `notice` gets what it tried. */
export function sealResponse(app: AppContext, notice: (message: string) => void): void {
  sealed.set(app, notice)
}

export function unsealResponse(app: AppContext): void {
  sealed.delete(app)
}

/** Writes the response status of the request being rendered; does nothing on the client. */
export function setResponseStatus(app: AppContext, status: number, statusText?: string): void {
  const { event } = app
  if (import.meta.client || !event) return
  const notice = sealed.get(app)
  if (notice) {
    notice(`setResponseStatus(${status}) after the response started streaming`)
    return
  }
  const checked = checkedStatus(status, statusText)
  event.response.status = checked.status
  event.response.statusText = checked.statusText
}

export function useResponseHeader(
  app: AppContext,
  name: string,
): { get(): string | undefined; set(value: string | undefined): void } {
  return {
    get: () => app.event?.response.headers.get(name) ?? undefined,
    set(value) {
      const { event } = app
      if (!event) return
      const cookie = name.toLowerCase() === "set-cookie"
      if (cookie && value === undefined) throw new DiagnosticError(HAMUR_E3056, {})
      const notice = sealed.get(app)
      if (notice) {
        notice(`useResponseHeader(${JSON.stringify(name)}) set after the response started streaming`)
        return
      }
      const headers = documentHeaders(event.response.headers)
      if (value === undefined) headers.delete(name)
      else if (cookie) headers.append(name, value)
      else headers.set(name, value)
    },
  }
}

/** Returns a function that puts the app's response status, status text and headers back as they are now; for a render pass that is dropped. */
export function snapshotResponse(app: object): () => void {
  const response = (app as Partial<AppContext>).event?.response
  if (!response) return () => {}
  const { status, statusText } = response
  const entries = [...response.headers].filter(([name]) => name !== "set-cookie")
  const cookies = response.headers.getSetCookie()
  return () => {
    response.status = status
    response.statusText = statusText
    const headers = documentHeaders(response.headers)
    for (const name of [...response.headers.keys()]) headers.delete(name)
    for (const [name, value] of entries) headers.append(name, value)
    for (const cookie of cookies) headers.append("set-cookie", cookie)
  }
}
