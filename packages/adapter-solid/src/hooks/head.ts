import { createEffect, onCleanup, untrack } from "solid-js"
import type { JSX } from "@solidjs/web"
import { isServer } from "@solidjs/web"
import { sanitizeHead, seoMetaToHead } from "hamur/adapter"
import type { HeadInput, HeadSafeInput, SeoMetaInput } from "hamur/app"
import { useAppState } from "../contexts.ts"

export function useHead(input: HeadInput | (() => HeadInput)): void {
  const state = useAppState("useHead")
  const resolve = () => (typeof input === "function" ? input() : input)
  const head = state().head
  const entry = head.push(untrack(resolve))
  if (!isServer) {
    onCleanup(() => {
      entry.dispose()
      head.apply()
    })
  }
  createEffect(resolve, (next) => {
    entry.patch(next)
    head.apply()
  })
}

export function useSeoMeta(input: SeoMetaInput | (() => SeoMetaInput)): void {
  useHead(() => seoMetaToHead(typeof input === "function" ? input() : input))
}

type ServerHeadInput = Omit<HeadInput, "title" | "titleTemplate">

type ServerSeoMetaInput = Omit<SeoMetaInput, "title" | "titleTemplate">

export function useHeadSafe(input: HeadSafeInput | (() => HeadSafeInput)): void {
  useHead(() => sanitizeHead(typeof input === "function" ? input() : input))
}

type HeadProps<K extends "meta" | "link" | "script" | "style"> = NonNullable<HeadInput[K]>[number] & {
  children?: never
}

type HeadAttrsProps = Record<string, string> & { children?: never }

export function HeadTitle(props: { title: string; template?: string; children?: never }): JSX.Element {
  useHead(() => ({ title: props.title, titleTemplate: props.template }))
  return null as unknown as JSX.Element
}

export function HeadMeta(props: HeadProps<"meta">): JSX.Element {
  useHead(() => ({ meta: [{ ...props }] }))
  return null as unknown as JSX.Element
}

export function HeadLink(props: HeadProps<"link">): JSX.Element {
  useHead(() => ({ link: [{ ...props }] }))
  return null as unknown as JSX.Element
}

export function HeadScript(props: HeadProps<"script">): JSX.Element {
  useHead(() => ({ script: [{ ...props }] }))
  return null as unknown as JSX.Element
}

export function HeadStyle(props: HeadProps<"style">): JSX.Element {
  useHead(() => ({ style: [{ ...props }] }))
  return null as unknown as JSX.Element
}

export function HtmlAttrs(props: HeadAttrsProps): JSX.Element {
  useHead(() => ({ htmlAttrs: { ...props } }))
  return null as unknown as JSX.Element
}

export function BodyAttrs(props: HeadAttrsProps): JSX.Element {
  useHead(() => ({ bodyAttrs: { ...props } }))
  return null as unknown as JSX.Element
}

export function useServerHead(input: ServerHeadInput | (() => ServerHeadInput)): void {
  if (!isServer) return
  untrack(useAppState("useServerHead")).head.push(
    untrack(() => (typeof input === "function" ? input() : input)),
    { server: true },
  )
}

export function useServerSeoMeta(input: ServerSeoMetaInput | (() => ServerSeoMetaInput)): void {
  useServerHead(() => seoMetaToHead(typeof input === "function" ? input() : input))
}
