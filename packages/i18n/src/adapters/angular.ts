import { Pipe, assertInInjectionContext, computed, signal, type PipeTransform } from "@angular/core"
import type { Signal, WritableSignal } from "@angular/core"
import { injectApp, injectRoute } from "@hamur/adapter-angular"
import type { CurrentLocale, I18nArgsTuple, I18nKey, I18nRuntime, LocaleInfo, RichJoin } from "../types.ts"
import { bindFunctions, currentLocale, i18nOf, onSetLocale, type I18nFunctions } from "./bind.ts"

export type { CurrentLocale }

const ESCAPES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }

const escapeHtml = (text: string): string => text.replace(/[&<>"']/g, (char) => ESCAPES[char]!)

/** `t.rich` gives HTML for `[innerHTML]`: the message text escaped, each handler's string as written. */
const join: RichJoin<string> = (parts) =>
  parts.map((part) => (typeof part === "string" ? escapeHtml(part) : part.node)).join("")

const holders = new WeakMap<I18nRuntime, WritableSignal<LocaleInfo>>()

function holderOf(i18n: I18nRuntime): Signal<LocaleInfo> {
  let holder = holders.get(i18n)
  if (!holder) {
    const created = signal(i18n.locale)
    holders.set(i18n, (holder = created))
    onSetLocale(i18n, () => created.set(i18n.locale))
  }
  return holder
}

export function injectLocale(): Signal<CurrentLocale> {
  assertInInjectionContext(injectLocale)
  const i18n = i18nOf(injectApp())
  const route = injectRoute()
  const holder = holderOf(i18n)
  return computed(() => {
    holder()
    return currentLocale(i18n, route().path)
  })
}

export function injectI18n(): I18nFunctions<string> & { locale: Signal<CurrentLocale> } {
  assertInInjectionContext(injectI18n)
  const i18n = i18nOf(injectApp())
  const route = injectRoute()
  const holder = holderOf(i18n)
  return {
    locale: injectLocale(),
    ...bindFunctions(() => {
      holder()
      return { i18n, route: route() }
    }, join),
  }
}

/**
 * `{{ "home.title" | t: { name } }}`. Not `pure`: Angular would call a pure pipe again only when the key or the arguments
 * object change, never when the locale does or a field of the arguments changes in place; the pipe translates on every check.
 */
@Pipe({ name: "t", pure: false })
export class TPipe implements PipeTransform {
  private readonly translate = injectI18n().t as (key: string, ...args: unknown[]) => string

  transform<K extends I18nKey>(key: K, ...args: I18nArgsTuple<K>): string {
    return this.translate(key, ...args)
  }
}
