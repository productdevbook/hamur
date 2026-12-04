import { createSubscriber } from "svelte/reactivity"
import { useApp, useRoute } from "@hamur/adapter-svelte"
import type { CurrentLocale, I18nRuntime, RichJoin } from "../types.ts"
import { bindFunctions, currentLocale, i18nOf, onSetLocale, type I18nFunctions } from "./bind.ts"

export type { CurrentLocale }

/** What `t.rich` returns in svelte: text and elements for a snippet to render with `{#each}`; a handler returns `[{ tag: "b", children: chunks }]`. */
export type SvelteRich = readonly (string | { readonly tag: string; readonly children: SvelteRich })[]

const join: RichJoin<SvelteRich> = (parts) => parts.flatMap((part) => (typeof part === "string" ? [part] : part.node))

const holders = new WeakMap<I18nRuntime, () => void>()

/** The holder of the locale: reading it inside an effect or a `$derived` re-runs it after every `setLocale`. */
function holderOf(i18n: I18nRuntime): () => void {
  let holder = holders.get(i18n)
  if (!holder) {
    const updates = new Set<() => void>()
    holders.set(
      i18n,
      (holder = createSubscriber((update) => {
        updates.add(update)
        return () => void updates.delete(update)
      })),
    )
    onSetLocale(i18n, () => {
      for (const update of [...updates]) update()
    })
  }
  return holder
}

export function useLocale(): CurrentLocale {
  const i18n = i18nOf(useApp())
  const route = useRoute()
  const holder = holderOf(i18n)
  const current = () => {
    holder()
    return currentLocale(i18n, route.path)
  }
  return {
    get code() {
      return current().code
    },
    get language() {
      return current().language
    },
    get dir() {
      return current().dir
    },
    get name() {
      return current().name
    },
    get locales() {
      return current().locales
    },
  }
}

export function useI18n(): I18nFunctions<SvelteRich> & { readonly locale: CurrentLocale } {
  const i18n = i18nOf(useApp())
  const route = useRoute()
  const holder = holderOf(i18n)
  const locale = useLocale()
  return {
    get locale() {
      return locale
    },
    ...bindFunctions(() => {
      holder()
      return { i18n, route }
    }, join),
  }
}
