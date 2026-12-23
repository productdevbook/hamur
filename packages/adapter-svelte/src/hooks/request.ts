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

export function useResponseHeader(name: string): { value: string | undefined } {
  const header = responseHeaderOf(useHeldApp(), name)
  return {
    get value() {
      return header.get()
    },
    set value(next: string | undefined) {
      header.set(next)
    },
  }
}
