import { createMemo, createSignal, type Accessor } from "solid-js"
import type { JSX } from "@solidjs/web"
import { useApp, useRoute } from "@hamur/adapter-solid"
import type { CurrentLocale, I18nRuntime, LocaleInfo, RichJoin } from "../types.ts"
import { bindFunctions, currentLocale, i18nOf, onSetLocale, type I18nFunctions } from "./bind.ts"

export type { CurrentLocale }

const join: RichJoin<JSX.Element> = (parts) => parts.map((part) => (typeof part === "string" ? part : part.node))

const holders = new WeakMap<I18nRuntime, Accessor<LocaleInfo>>()

function holderOf(i18n: I18nRuntime): Accessor<LocaleInfo> {
  let holder = holders.get(i18n)
  if (!holder) {
    const [read, write] = createSignal(i18n.locale)
    holders.set(i18n, (holder = read))
    onSetLocale(i18n, () => void write(i18n.locale))
  }
  return holder
}

export function useLocale(): Accessor<CurrentLocale> {
  const i18n = i18nOf(useApp())
  const route = useRoute()
  const holder = holderOf(i18n)
  return createMemo(() => {
    holder()
    return currentLocale(i18n, route().path)
  })
}

export function useI18n(): I18nFunctions<JSX.Element> & { locale: Accessor<CurrentLocale> } {
  const i18n = i18nOf(useApp())
  const route = useRoute()
  const holder = holderOf(i18n)
  return {
    locale: useLocale(),
    ...bindFunctions(() => {
      holder()
      return { i18n, route: route() }
    }, join),
  }
}
