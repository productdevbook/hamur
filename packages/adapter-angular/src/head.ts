import { DestroyRef, assertInInjectionContext, effect, inject, untracked } from "@angular/core"
import { headOf, sanitizeHead, seoMetaToHead } from "hamur/adapter"
import type { HeadInput, HeadSafeInput, SeoMetaInput } from "hamur/app"
import { HAMUR_APP, HAMUR_LEVEL_DISPOSE, onServer, required } from "./context.ts"

type ServerHeadInput = Omit<HeadInput, "title" | "titleTemplate">
type ServerSeoMetaInput = Omit<SeoMetaInput, "title" | "titleTemplate">
type Input<T> = T | (() => T)

const resolve = <T>(input: Input<T>): T => (typeof input === "function" ? (input as () => T)() : input)

/** An entry of the request's head, patched when the signals its function reads change and removed with the component; the server's head is the request's, so nothing is removed there. */
export function injectHead(input: Input<HeadInput>): void {
  assertInInjectionContext(injectHead)
  const head = headOf(required(HAMUR_APP, "injectHead"))
  const server = onServer()
  const entry = head.push(untracked(() => resolve(input)))
  if (!server) {
    let disposed = false
    const dispose = () => {
      if (disposed) return
      disposed = true
      entry.dispose()
      head.apply()
    }
    inject(DestroyRef).onDestroy(dispose)
    inject(HAMUR_LEVEL_DISPOSE, { optional: true })?.(dispose)
  }
  effect(() => {
    const next = resolve(input)
    untracked(() => {
      entry.patch(next)
      if (!server) head.apply()
    })
  })
}

export function injectSeoMeta(input: Input<SeoMetaInput>): void {
  assertInInjectionContext(injectSeoMeta)
  injectHead(() => seoMetaToHead(resolve(input)))
}

export function injectHeadSafe(input: Input<HeadSafeInput>): void {
  assertInInjectionContext(injectHeadSafe)
  injectHead(() => sanitizeHead(resolve(input)))
}

/** Tags written for the server render only; the browser does nothing. */
export function injectServerHead(input: Input<ServerHeadInput>): void {
  assertInInjectionContext(injectServerHead)
  const head = headOf(required(HAMUR_APP, "injectServerHead"))
  if (!onServer()) return
  const entry = head.push(
    untracked(() => resolve(input)),
    { server: true },
  )
  if (typeof input === "function") effect(() => entry.patch(resolve(input)))
}

export function injectServerSeoMeta(input: Input<ServerSeoMetaInput>): void {
  assertInInjectionContext(injectServerSeoMeta)
  injectServerHead(() => seoMetaToHead(resolve(input)))
}
