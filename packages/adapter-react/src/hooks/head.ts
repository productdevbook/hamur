import { useContext, useId, useLayoutEffect, useRef } from "react"
import { requireApp, sanitizeHead, seoMetaToHead, headOf } from "hamur/adapter"
import type { Head, HeadEntry, HeadInput, HeadSafeInput, SeoMetaInput } from "hamur/app"
import { HAMUR_E4001 } from "../diagnostics/HAMUR_E4001.ts"
import { AppContextContext, HeadContext } from "../contexts.ts"
import { mountHead, nextRank } from "../head.ts"

const isServer = typeof window === "undefined"

const pendingApply = new WeakSet<Head>()

function scheduleApply(head: Head) {
  if (pendingApply.has(head)) return
  pendingApply.add(head)
  queueMicrotask(() => {
    pendingApply.delete(head)
    head.apply()
  })
}

const pushed = new WeakMap<Head, Map<string, HeadEntry>>()

// Both paths call useId: the ids a component creates after useHead must come out the same on the server and the client.
function useHeadOnServer(head: Head, input: HeadInput, options?: { server: true }): void {
  const id = useId()
  const ids = pushed.get(head) ?? new Map<string, HeadEntry>()
  pushed.set(head, ids)
  const entry = ids.get(id)
  if (entry) entry.patch(input)
  else ids.set(id, head.push(input, options))
}

function useClientHead(head: Head, input: HeadInput): void {
  useId()
  const rank = useRef(0)
  rank.current ||= nextRank()
  const entry = useRef<HeadEntry | undefined>(undefined)
  useLayoutEffect(() => {
    entry.current = mountHead(head, rank.current, input)
    scheduleApply(head)
    return () => {
      entry.current?.dispose()
      entry.current = undefined
      scheduleApply(head)
    }
  }, [head])
  useLayoutEffect(() => {
    entry.current?.patch(input)
    scheduleApply(head)
  })
}

/** An island's root gives no head: it reads the page's one from the app. */
function useHeldHead(): Head | null | undefined {
  const app = useContext(AppContextContext)
  return useContext(HeadContext) ?? (app && headOf(app))
}

export function useHead(input: HeadInput): void {
  const head = useHeldHead()
  if (!head) requireApp("useHead", HAMUR_E4001)
  if (isServer) useHeadOnServer(head, input)
  else useClientHead(head, input)
}

export function useSeoMeta(input: SeoMetaInput): void {
  useHead(seoMetaToHead(input))
}

type ServerHeadInput = Omit<HeadInput, "title" | "titleTemplate">

type ServerSeoMetaInput = Omit<SeoMetaInput, "title" | "titleTemplate">

export function useHeadSafe(input: HeadSafeInput): void {
  useHead(sanitizeHead(input))
}

type HeadProps<K extends "meta" | "link" | "script" | "style"> = NonNullable<HeadInput[K]>[number] & {
  children?: never
}

type HeadAttrsProps = Record<string, string> & { children?: never }

export function HeadTitle({ title, template }: { title: string; template?: string; children?: never }): null {
  useHead({ title, titleTemplate: template })
  return null
}

export function HeadMeta(props: HeadProps<"meta">): null {
  useHead({ meta: [{ ...props }] })
  return null
}

export function HeadLink(props: HeadProps<"link">): null {
  useHead({ link: [{ ...props }] })
  return null
}

export function HeadScript(props: HeadProps<"script">): null {
  useHead({ script: [{ ...props }] })
  return null
}

export function HeadStyle(props: HeadProps<"style">): null {
  useHead({ style: [{ ...props }] })
  return null
}

export function HtmlAttrs(props: HeadAttrsProps): null {
  useHead({ htmlAttrs: { ...props } })
  return null
}

export function BodyAttrs(props: HeadAttrsProps): null {
  useHead({ bodyAttrs: { ...props } })
  return null
}

/** The client build leaves the call without its arguments; it still calls `useId`, as the server does. */
export function useServerHead(input: ServerHeadInput): void {
  const head = useHeldHead()
  if (!head) requireApp("useServerHead", HAMUR_E4001)
  if (isServer) useHeadOnServer(head, input, { server: true })
  else useId()
}

export function useServerSeoMeta(input: ServerSeoMetaInput): void {
  useServerHead(isServer ? seoMetaToHead(input) : {})
}
