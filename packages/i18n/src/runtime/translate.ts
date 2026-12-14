import type { LocaleInfo, RichParts, Translator } from "../types.ts"
import { fallbackChain, type Fallback } from "./chain.ts"
import { createFormatters, type FormatterTexts, type Formatters } from "./format.ts"
import type { Catalog, Message, MessageStore } from "./messages.ts"
import { renderRich, richText } from "./rich.ts"
import { DiagnosticError } from "hamur/adapter"
import { HAMUR_E5850 } from "hamur/diagnostics/i18n/HAMUR_E5850"

export interface TranslatorSettings {
  defaultLocale: LocaleInfo
  fallback: Fallback
  /** Every configured locale, to format a message taken from a locale of the chain; the default locale alone when absent. */
  locales?: readonly LocaleInfo[]
  timeZone: string
  /** Missing keys and arguments are logged once each. */
  dev: boolean
  store: MessageStore
}

/** The formatted-text table of one app context; `translatorOf(locale, scope)` keeps one translator set per scope. */
export interface TextScope {
  owner: object
  texts: FormatterTexts
}

interface Translators {
  formatters: Map<string, Formatters>
  translators: Map<string, Translator>
}

/** `t.dynamic` takes any key, so `constructor` must not reach `Object.prototype`. */
const messageOf = (catalog: Catalog | undefined, key: string): Message | undefined =>
  catalog && Object.hasOwn(catalog, key) ? catalog[key] : undefined

/** `translator(locale)`; throws `i18n: locale "fr" is not loaded` until its catalog is in the store. */
export function createTranslators(settings: TranslatorSettings): (locale: LocaleInfo, scope?: TextScope) => Translator {
  const { defaultLocale, fallback, timeZone, dev, store } = settings
  const byCode = new Map<string, LocaleInfo>((settings.locales ?? [defaultLocale]).map((info) => [info.code, info]))
  const shared: Translators = { formatters: new Map(), translators: new Map() }
  const scoped = new WeakMap<object, Translators>()
  const reported = new Set<string>()
  const report = (text: string, ...parts: string[]) => {
    if (!dev || reported.has(parts.join("\0"))) return
    reported.add(parts.join("\0"))
    console.warn(`[hamur] i18n: ${text}`)
  }

  return (locale, scope) => {
    if (!store.get(locale.code)) throw new DiagnosticError(HAMUR_E5850, { code: locale.code })
    let set = scope ? scoped.get(scope.owner) : shared
    if (!set) scoped.set(scope!.owner, (set = { formatters: new Map(), translators: new Map() }))
    const { formatters, translators } = set
    const formattersOf = (info: LocaleInfo): Formatters => {
      let f = formatters.get(info.language)
      if (!f) formatters.set(info.language, (f = createFormatters(info.language, timeZone, scope?.texts)))
      return f
    }
    const known = translators.get(locale.code)
    if (known) return known
    const own = formattersOf(locale)
    const chain = fallbackChain(fallback, defaultLocale.code, locale.code)
    const render = (key: string, message: Message, f: Formatters, rest: unknown[]): string | RichParts => {
      if (typeof message === "string") return message
      const given = (rest[0] ?? {}) as Record<string, unknown>
      const args = dev
        ? new Proxy(given, {
            has(target, name) {
              const present = Reflect.has(target, name) && target[name as string] !== undefined
              if (!present)
                report(
                  `${JSON.stringify(key)} in ${locale.code} needs the argument ${JSON.stringify(name)}`,
                  "arg",
                  key,
                  locale.code,
                  String(name),
                )
              return present
            },
          })
        : given
      return message(args, f)
    }
    const fromRemote = (code: string, key: string, f: Formatters, rest: unknown[]): string | RichParts | undefined => {
      const message = messageOf(store.remote(code), key)
      if (message === undefined) return undefined
      try {
        return render(key, message, f, rest)
      } catch {
        return undefined
      }
    }
    const lookup = (key: string, rest: unknown[]): string | RichParts => {
      const remote = fromRemote(locale.code, key, own, rest)
      if (remote !== undefined) return remote
      const message = messageOf(store.get(locale.code), key)
      if (message !== undefined) {
        if (store.filled(locale.code)?.has(key))
          report(`missing ${JSON.stringify(key)} in ${locale.code}`, "key", key, locale.code)
        return render(key, message, own, rest)
      }
      report(`missing ${JSON.stringify(key)} in ${locale.code}`, "key", key, locale.code)
      for (const code of chain) {
        const info = byCode.get(code)
        if (!info) continue
        const f = formattersOf(info)
        const fallbackRemote = fromRemote(code, key, f, rest)
        if (fallbackRemote !== undefined) return fallbackRemote
        const fallbackMessage = messageOf(store.get(code), key)
        if (fallbackMessage !== undefined) return render(key, fallbackMessage, f, rest)
      }
      return key
    }
    const translator: Translator = {
      locale,
      t(key: string, ...rest: unknown[]) {
        const out = lookup(key, rest)
        return typeof out === "string" ? out : richText(out)
      },
      dynamic(key, args) {
        const out = lookup(key, [args])
        return typeof out === "string" ? out : richText(out)
      },
      rich(key, args, handlers, join) {
        const out = lookup(key as string, [args])
        return renderRich(typeof out === "string" ? [out] : out, handlers, join)
      },
      n: (value, options) => own.n(value, options),
      d: (value, options) => own.d(value, options),
    }
    translators.set(locale.code, translator)
    return translator
  }
}
