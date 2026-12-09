import { component$, useId, useServerData, useTask$ } from "@qwik.dev/core"
import { isServer } from "@qwik.dev/core/build"
import { DiagnosticError, sanitizeHead, seoMetaToHead } from "hamur/adapter"
import type { HeadInput, HeadSafeInput, SeoMetaInput } from "hamur/app"
import { clientContext, startedClientContext } from "./client-context.ts"
import { entriesOf, recordServed } from "./head-entries.ts"
import type { Context } from "./routing.tsx"
import { useStarted } from "./started.tsx"

/** The input of `useHead`: the contract's, with a `titleTemplate` that is a string, which the page can carry to the browser. */
type QwikHeadInput = Omit<HeadInput, "titleTemplate"> & { titleTemplate?: string }

const TEMPLATE_FUNCTION =
  "@hamur/adapter-qwik: useHead({ titleTemplate }) got a function, which the page cannot carry to the browser; use a string with %s"

function addHead(input: HeadInput | (() => HeadInput)): void {
  const id = useId()
  const served = useServerData<Context>("hamur")
  const started = useStarted()
  useTask$(({ track, cleanup }) => {
    if (!track(() => started.value)) return
    cleanup(() => {
      const ctx = startedClientContext()
      if (!ctx) return
      const own = entriesOf(ctx.head)
      own.get(id)?.dispose()
      own.delete(id)
      ctx.head.apply()
    })
  })
  const value = typeof input === "function" ? input() : input
  if (typeof value.titleTemplate === "function") throw new DiagnosticError("HAMUR_E4709", TEMPLATE_FUNCTION)
  const ctx = served ?? startedClientContext()
  if (!ctx) throw clientContext()
  if (!("head" in ctx)) return
  const own = entriesOf(ctx.head)
  const entry = own.get(id)
  if (entry) entry.patch(value)
  else own.set(id, ctx.head.push(value))
  if (isServer) recordServed(ctx.head, id, value)
  else ctx.head.apply()
}

/**
 * Adds `input` to the page's head; a function is read again on each render of the component. On the server it joins the
 * document's head and the page carries it to the browser's head; in the browser the head follows each render and drops the
 * entry when the component leaves, a resumed component's too. A `titleTemplate` is a string: a function throws.
 */
export function useHead(input: QwikHeadInput | (() => QwikHeadInput)): void {
  addHead(input)
}

/** `useHead` of the meta tags `input` names (`title`, `description`, `ogImage`, …). */
export function useSeoMeta(input: SeoMetaInput | (() => SeoMetaInput)): void {
  addHead(() => seoMetaToHead(typeof input === "function" ? input() : input))
}

/** `useHead` with only the tags and attributes that cannot run code: no script, no event handler, no `javascript:` URL. */
export function useHeadSafe(input: HeadSafeInput | (() => HeadSafeInput)): void {
  addHead(() => sanitizeHead(typeof input === "function" ? input() : input))
}

type HeadProps<K extends "meta" | "link" | "script" | "style"> = NonNullable<HeadInput[K]>[number]
type HeadAttrsProps = Record<string, string>

/** The page's `<title>`, with `template` as its `titleTemplate`. */
export const HeadTitle = component$((props: { title: string; template?: string }) => {
  useHead({ title: props.title, titleTemplate: props.template })
  return null
})

/** A `<meta>` of the page's head with these attributes. */
export const HeadMeta = component$((props: HeadProps<"meta">) => {
  useHead({ meta: [{ ...props }] })
  return null
})

/** A `<link>` of the page's head with these attributes. */
export const HeadLink = component$((props: HeadProps<"link">) => {
  useHead({ link: [{ ...props }] })
  return null
})

/** A `<script>` of the page's head with these attributes. */
export const HeadScript = component$((props: HeadProps<"script">) => {
  useHead({ script: [{ ...props }] })
  return null
})

/** A `<style>` of the page's head with these attributes. */
export const HeadStyle = component$((props: HeadProps<"style">) => {
  useHead({ style: [{ ...props }] })
  return null
})

/** Attributes of the document's `<html>`. */
export const HtmlAttrs = component$((props: HeadAttrsProps) => {
  useHead({ htmlAttrs: { ...props } })
  return null
})

/** Attributes of the document's `<body>`. */
export const BodyAttrs = component$((props: HeadAttrsProps) => {
  useHead({ bodyAttrs: { ...props } })
  return null
})
