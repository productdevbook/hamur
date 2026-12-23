import { untrack } from "svelte"
import { sanitizeHead, seoMetaToHead } from "hamur/adapter"
import type { HeadEntry, HeadInput, HeadSafeInput, SeoMetaInput } from "hamur/app"
import { watch, watchPre } from "../effect.svelte.ts"
import { useAppState } from "../contexts.ts"

export function useHead(input: HeadInput | (() => HeadInput)): void {
  const read = useAppState("useHead")
  const resolve = () => (typeof input === "function" ? input() : input)
  const head = read().head
  if (typeof document === "undefined") {
    head.push(resolve())
    return
  }
  let entry: HeadEntry | undefined
  watchPre(() => {
    entry = head.push(untrack(resolve))
    return () => {
      entry?.dispose()
      entry = undefined
      head.apply()
    }
  })
  watch(() => {
    entry?.patch(resolve())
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

export function useServerHead(input: ServerHeadInput | (() => ServerHeadInput)): void {
  if (typeof document !== "undefined") return
  useAppState("useServerHead")().head.push(typeof input === "function" ? input() : input, { server: true })
}

export function useServerSeoMeta(input: ServerSeoMetaInput | (() => ServerSeoMetaInput)): void {
  useServerHead(() => seoMetaToHead(typeof input === "function" ? input() : input))
}
