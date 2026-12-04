import { computed, createTextVNode, shallowRef, type ComputedRef, type ShallowRef, type VNode } from "vue"
import { useApp, useRoute } from "@hamur/adapter-vue"
import type { CurrentLocale, I18nRuntime, LocaleInfo, RichJoin } from "../types.ts"
import { bindFunctions, currentLocale, i18nOf, onSetLocale, type I18nFunctions } from "./bind.ts"

export type { CurrentLocale }

const join: RichJoin<VNode[]> = (parts) =>
  parts.flatMap((part) => (typeof part === "string" ? [createTextVNode(part)] : part.node))

const holders = new WeakMap<I18nRuntime, ShallowRef<LocaleInfo>>()

function holderOf(i18n: I18nRuntime): ShallowRef<LocaleInfo> {
  let holder = holders.get(i18n)
  if (!holder) {
    const created = shallowRef(i18n.locale)
    holders.set(i18n, (holder = created))
    onSetLocale(i18n, () => void (created.value = i18n.locale))
  }
  return holder
}

export function useLocale(): ComputedRef<CurrentLocale> {
  const i18n = i18nOf(useApp())
  const route = useRoute()
  const holder = holderOf(i18n)
  return computed(() => {
    void holder.value
    return currentLocale(i18n, route.path)
  })
}

export function useI18n(): I18nFunctions<VNode[]> & { locale: ComputedRef<CurrentLocale> } {
  const i18n = i18nOf(useApp())
  const route = useRoute()
  const holder = holderOf(i18n)
  return {
    locale: useLocale(),
    ...bindFunctions(() => {
      void holder.value
      return { i18n, route }
    }, join),
  }
}
