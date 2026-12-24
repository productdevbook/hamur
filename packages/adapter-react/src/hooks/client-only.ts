import type { ReactNode } from "react"
import { createElement, useSyncExternalStore } from "react"
import { ClientOnlyContext } from "../client-component.ts"
import { noopSubscribe } from "./shared.ts"

const isDev = (import.meta as { dev?: boolean }).dev === true

export function ClientOnly({ children, fallback }: { children?: ReactNode; fallback?: ReactNode }): ReactNode {
  const hydrated = useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  )
  if (!hydrated) return fallback ?? null
  return createElement(ClientOnlyContext.Provider, { value: { fallback } }, children)
}

export function DevOnly({ children, fallback }: { children?: ReactNode; fallback?: ReactNode }): ReactNode {
  return isDev ? children : (fallback ?? null)
}
