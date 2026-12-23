import type { Accessor } from "solid-js"
import type { JSX } from "@solidjs/web"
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

export function useResponseHeader(name: string): [Accessor<string | undefined>, (value: string | undefined) => void] {
  const header = responseHeaderOf(useHeldApp(), name)
  return [() => header.get(), header.set]
}

export function HttpStatusCode(props: { code: number; text?: string }): JSX.Element {
  setResponseStatus(props.code, props.text)
  return null as unknown as JSX.Element
}

export function HttpHeader(props: { name: string; value: string }): JSX.Element {
  responseHeaderOf(useHeldApp(), props.name).set(props.value)
  return null as unknown as JSX.Element
}
