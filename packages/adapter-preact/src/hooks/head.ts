import type { FunctionComponent } from "preact"
import { useContext, useLayoutEffect, useRef } from "preact/hooks"
import { requireApp, sanitizeHead, seoMetaToHead, headOf } from "hamur/adapter"
import type { Head, HeadEntry, HeadInput, HeadSafeInput, SeoMetaInput } from "hamur/app"
import { HAMUR_E4401 } from "../diagnostics/HAMUR_E4401.ts"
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

function useHeadOnServer(head: Head, input: HeadInput, options?: { server: true }): void {
  const entry = useRef<HeadEntry | undefined>(undefined)
  if (entry.current) entry.current.patch(input)
  else entry.current = head.push(input, options)
}

function useClientHead(head: Head, input: HeadInput): void {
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
function useHeldHead(): Head | null {
  const app = useContext(AppContextContext)
  return useContext(HeadContext) ?? (app && headOf(app))
}

export function useHead(input: HeadInput): void {
  const head = useHeldHead()
  if (!head) requireApp("useHead", HAMUR_E4401)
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

type HeadProps<K extends "meta" | "link" | "script" | "style"> = NonNullable<HeadInput[K]>[number]

type HeadAttrsProps = Record<string, string>

export function HeadTitle({ title, template }: { title: string; template?: string }): null {
  useHead({ title, titleTemplate: template })
  return null
}

export const HeadMeta: FunctionComponent<HeadProps<"meta">> = (props) => {
  useHead({ meta: [{ ...(props as HeadProps<"meta">) }] })
  return null
}

export const HeadLink: FunctionComponent<HeadProps<"link">> = (props) => {
  useHead({ link: [{ ...(props as HeadProps<"link">) }] })
  return null
}

export const HeadScript: FunctionComponent<HeadProps<"script">> = (props) => {
  useHead({ script: [{ ...(props as HeadProps<"script">) }] })
  return null
}

export const HeadStyle: FunctionComponent<HeadProps<"style">> = (props) => {
  useHead({ style: [{ ...(props as HeadProps<"style">) }] })
  return null
}

export const HtmlAttrs: FunctionComponent<HeadAttrsProps> = (props) => {
  useHead({ htmlAttrs: { ...(props as HeadAttrsProps) } })
  return null
}

export const BodyAttrs: FunctionComponent<HeadAttrsProps> = (props) => {
  useHead({ bodyAttrs: { ...(props as HeadAttrsProps) } })
  return null
}

export function useServerHead(input: ServerHeadInput): void {
  if (!isServer) return
  const head = useHeldHead()
  if (!head) requireApp("useServerHead", HAMUR_E4401)
  useHeadOnServer(head, input, { server: true })
}

export function useServerSeoMeta(input: ServerSeoMetaInput): void {
  if (isServer) useServerHead(seoMetaToHead(input))
}
