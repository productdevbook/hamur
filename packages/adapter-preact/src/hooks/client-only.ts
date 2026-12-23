import type { ComponentChildren } from "preact"
import { createElement } from "preact"
import { useEffect, useState as useLocalState } from "preact/hooks"
import { ClientOnlyContext } from "../client-component.ts"

const isDev = (import.meta as { dev?: boolean }).dev === true

export function ClientOnly({ children, fallback }: { children?: ComponentChildren; fallback?: ComponentChildren }) {
  const [hydrated, setHydrated] = useLocalState(false)
  useEffect(() => setHydrated(true), [])
  if (!hydrated) return fallback ?? null
  return createElement(ClientOnlyContext.Provider, { value: { fallback } }, children)
}

export function DevOnly({ children, fallback }: { children?: ComponentChildren; fallback?: ComponentChildren }) {
  return isDev ? children : (fallback ?? null)
}
