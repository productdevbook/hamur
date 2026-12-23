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

export function useResponseHeader(name: string): [string | undefined, (value: string | undefined) => void] {
  const header = responseHeaderOf(useHeldApp(), name)
  return [header.get(), header.set]
}

export function HttpStatusCode({ code, text }: { code: number; text?: string }): null {
  setResponseStatus(code, text)
  return null
}

export function HttpHeader({ name, value }: { name: string; value: string }): null {
  responseHeaderOf(useHeldApp(), name).set(value)
  return null
}
