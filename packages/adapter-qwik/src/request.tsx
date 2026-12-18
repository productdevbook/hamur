import { component$, useServerData } from "@qwik.dev/core"
import {
  setResponseStatus as setResponseStatusOf,
  usePreviewMode as previewModeOf,
  useRequestEvent as requestEventOf,
  useRequestFetch as requestFetchOf,
  useRequestHeader as requestHeaderOf,
  useRequestHeaders as requestHeadersOf,
  useRequestURL as requestURLOf,
  useResponseHeader as responseHeaderOf,
} from "hamur/app"
import type { $Fetch, AppContext, PreviewMode } from "hamur/app"
import type { HamurEvent } from "hamur/server"
import { clientContext } from "./client-context.ts"
import { type Context, contextOf } from "./routing.tsx"

/** The render's app context on the server; in the browser the started client's, which a render before the start waits for. */
function requestApp(): AppContext {
  const ctx = contextOf(useServerData<Context>("hamur"))
  if (!ctx) throw clientContext()
  return ctx.app
}

/** The app context of the render on the server and of the started client in the browser. */
export function useApp(): AppContext {
  return requestApp()
}

/** The request's event while the server renders; `undefined` in the browser. */
export function useRequestEvent(): HamurEvent | undefined {
  return requestEventOf(requestApp())
}

/** The request's headers while the server renders, only `names` when given; `{}` in the browser. */
export function useRequestHeaders(names?: readonly string[]): Record<string, string> {
  return requestHeadersOf(requestApp(), names)
}

/** One header of the request while the server renders; `undefined` in the browser. */
export function useRequestHeader(name: string): string | undefined {
  return requestHeaderOf(requestApp(), name)
}

/** Preview mode: enabled by the payload's `draft` or by `?preview=true` on the first URL; `state` is the app's own store for preview values. */
export function usePreviewMode(): PreviewMode {
  return previewModeOf(requestApp())
}

/** The request's URL on the server, the page's in the browser. */
export function useRequestURL(): URL {
  return requestURLOf(requestApp())
}

/** `$fetch` bound to the request on the server, so an in-process call forwards its cookie; the plain `$fetch` in the browser. */
export function useRequestFetch(): $Fetch {
  return requestFetchOf(requestApp())
}

/** Sets the status of the server's answer while it has not started; nothing in the browser. */
export function setResponseStatus(status: number, statusText?: string): void {
  setResponseStatusOf(requestApp(), status, statusText)
}

/** A header of the server's answer: its value and a setter, which does nothing in the browser. */
export function useResponseHeader(name: string): [string | undefined, (value: string | undefined) => void] {
  const header = responseHeaderOf(requestApp(), name)
  return [header.get(), header.set]
}

/** Sets the status of the server's answer from the render; renders nothing. */
export const HttpStatusCode = component$((props: { code: number; text?: string }) => {
  setResponseStatus(props.code, props.text)
  return null
})

/** Sets a header of the server's answer from the render; renders nothing. */
export const HttpHeader = component$((props: { name: string; value: string }) => {
  responseHeaderOf(requestApp(), props.name).set(props.value)
  return null
})
