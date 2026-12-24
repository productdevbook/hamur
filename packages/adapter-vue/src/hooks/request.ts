import type { FunctionalComponent, Ref } from "vue"
import { customRef } from "vue"
import type { $Fetch } from "hamur/app"
import {
  setResponseStatus as setResponseStatusOf,
  useResponseHeader as responseHeaderOf,
  useRequestEvent as requestEventOf,
  useRequestFetch as requestFetchOf,
  useRequestHeader as requestHeaderOf,
  useRequestHeaders as requestHeadersOf,
  useRequestURL as requestURLOf,
} from "hamur/app"
import type { HamurEvent } from "hamur/server"
import { useHeldApp } from "./held-app.ts"

export function useRequestEvent(): HamurEvent | undefined {
  return requestEventOf(useHeldApp())
}

export function useRequestHeaders(names?: readonly string[]): Record<string, string> {
  return requestHeadersOf(useHeldApp(), names)
}

export function useRequestHeader(name: string): string | undefined {
  return requestHeaderOf(useHeldApp(), name)
}

export function useRequestURL(): URL {
  return requestURLOf(useHeldApp())
}

export function useRequestFetch(): $Fetch {
  return requestFetchOf(useHeldApp())
}

export function setResponseStatus(status: number, statusText?: string): void {
  setResponseStatusOf(useHeldApp(), status, statusText)
}

export function useResponseHeader(name: string): Ref<string | undefined> {
  const header = responseHeaderOf(useHeldApp(), name)
  return customRef<string | undefined>((track) => ({
    get() {
      track()
      return header.get()
    },
    set: header.set,
  }))
}

export const HttpStatusCode: FunctionalComponent<{ code: number; text?: string }> = (props) => {
  setResponseStatus(props.code, props.text)
  return null
}
HttpStatusCode.props = ["code", "text"]

export const HttpHeader: FunctionalComponent<{ name: string; value: string }> = (props) => {
  responseHeaderOf(useHeldApp(), props.name).set(props.value)
  return null
}
HttpHeader.props = ["name", "value"]
