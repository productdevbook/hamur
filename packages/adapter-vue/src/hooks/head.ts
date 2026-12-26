import type { DefineSetupFnComponent, MaybeRefOrGetter } from "vue"
import {
  defineComponent,
  getCurrentScope,
  inject,
  onBeforeUpdate,
  onMounted,
  onScopeDispose,
  shallowRef,
  watch,
} from "vue"
import { requireApp, sanitizeHead, seoMetaToHead, headOf } from "hamur/adapter"
import type { Head, HeadInput, HeadSafeInput, SeoMetaInput } from "hamur/app"
import { AppKey, HeadKey, HeadPatchesKey } from "../keys.ts"
import { deepToValue, hasReactive } from "../async-data.ts"
import { HAMUR_E4104 } from "../diagnostics/HAMUR_E4104.ts"

const pendingApply = new WeakSet<Head>()

function scheduleApply(head: Head) {
  if (pendingApply.has(head)) return
  pendingApply.add(head)
  queueMicrotask(() => {
    pendingApply.delete(head)
    head.apply()
  })
}

type MaybeRefOrGetterDeep<T> = MaybeRefOrGetter<
  T extends (...args: never[]) => unknown
    ? T
    : T extends readonly (infer U)[]
      ? MaybeRefOrGetterDeep<U>[]
      : T extends object
        ? { [K in keyof T]: MaybeRefOrGetterDeep<T[K]> }
        : T
>

const headValue = <T>(input: MaybeRefOrGetterDeep<T>) => deepToValue(input, true) as T

/** An island's root gives no head: it reads the page's one from the app. */
function heldHead(): Head | null {
  const app = inject(AppKey, null)
  return inject(HeadKey, null) ?? (app && headOf(app))
}

export function useHead(input: MaybeRefOrGetterDeep<HeadInput>): void {
  const head = heldHead()
  if (!head) requireApp("useHead", HAMUR_E4104)
  const entry = head.push(headValue<HeadInput>(input))
  const patches = inject(HeadPatchesKey, null)
  if (hasReactive(input)) patches?.push(() => entry.patch(headValue<HeadInput>(input)))
  if (!patches) {
    onMounted(() => scheduleApply(head))
    watch(
      () => headValue<HeadInput>(input),
      (next) => {
        entry.patch(next)
        scheduleApply(head)
      },
      { deep: true },
    )
  }
  if (getCurrentScope()) {
    onScopeDispose(() => {
      entry.dispose()
      if (typeof document !== "undefined") scheduleApply(head)
    })
  }
}

export function useSeoMeta(input: MaybeRefOrGetterDeep<SeoMetaInput>): void {
  useHead(() => seoMetaToHead(headValue<SeoMetaInput>(input)))
}

type ServerHeadInput = Omit<HeadInput, "title" | "titleTemplate">

type ServerSeoMetaInput = Omit<SeoMetaInput, "title" | "titleTemplate">

export function useHeadSafe(input: MaybeRefOrGetterDeep<HeadSafeInput>): void {
  useHead(() => sanitizeHead(headValue<HeadSafeInput>(input)))
}

type HeadProps<K extends "meta" | "link" | "script" | "style"> = NonNullable<HeadInput[K]>[number]

// The attributes are not reactive; a snapshot taken before each update lets the getter of useHead track them.
function headAttrsComponent<P extends Record<string, any>>(
  name: string,
  toInput: (attrs: Record<string, unknown>) => HeadInput,
): DefineSetupFnComponent<P> {
  return defineComponent(
    (_props: P, { attrs }) => {
      const snapshot = shallowRef({ ...attrs })
      onBeforeUpdate(() => (snapshot.value = { ...attrs }))
      useHead(() => toInput(snapshot.value))
      return () => null
    },
    { name, inheritAttrs: false },
  ) as unknown as DefineSetupFnComponent<P>
}

export const HeadTitle = defineComponent(
  (props: { title: string; template?: string }) => {
    useHead(() => ({ title: props.title, titleTemplate: props.template }))
    return () => null
  },
  { name: "HeadTitle", props: ["title", "template"] },
)

export const HeadMeta = headAttrsComponent<HeadProps<"meta">>("HeadMeta", (attrs) => ({
  meta: [attrs as HeadProps<"meta">],
}))

export const HeadLink = headAttrsComponent<HeadProps<"link">>("HeadLink", (attrs) => ({
  link: [attrs as HeadProps<"link">],
}))

export const HeadScript = headAttrsComponent<HeadProps<"script">>("HeadScript", (attrs) => ({
  script: [attrs as HeadProps<"script">],
}))

export const HeadStyle = headAttrsComponent<HeadProps<"style">>("HeadStyle", (attrs) => ({
  style: [attrs as HeadProps<"style">],
}))

export const HtmlAttrs = headAttrsComponent<Record<string, string>>("HtmlAttrs", (attrs) => ({
  htmlAttrs: attrs as Record<string, string>,
}))

export const BodyAttrs = headAttrsComponent<Record<string, string>>("BodyAttrs", (attrs) => ({
  bodyAttrs: attrs as Record<string, string>,
}))

export function useServerHead(input: MaybeRefOrGetterDeep<ServerHeadInput>): void {
  if (typeof document !== "undefined") return
  const head = heldHead()
  if (!head) requireApp("useServerHead", HAMUR_E4104)
  const entry = head.push(headValue<ServerHeadInput>(input), { server: true })
  if (hasReactive(input)) inject(HeadPatchesKey, null)?.push(() => entry.patch(headValue<ServerHeadInput>(input)))
}

export function useServerSeoMeta(input: MaybeRefOrGetterDeep<ServerSeoMetaInput>): void {
  useServerHead(() => seoMetaToHead(headValue<ServerSeoMetaInput>(input)))
}
