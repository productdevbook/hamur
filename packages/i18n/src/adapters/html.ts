import { useApp, useRoute } from "@hamur/adapter-html"
import type { CurrentLocale, RichJoin, Translator } from "../types.ts"
import { bindFunctions, currentLocale, i18nOf, type I18nFunctions } from "./bind.ts"

export type { CurrentLocale }

const ESCAPES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }

const escapeHtml = (text: string): string => text.replace(/[&<>"']/g, (char) => ESCAPES[char]!)

const join: RichJoin<string> = (parts) =>
  parts.map((part) => (typeof part === "string" ? escapeHtml(part) : part.node)).join("")

export function useLocale(): CurrentLocale {
  return currentLocale(i18nOf(useApp()), useRoute().path)
}

export function useI18n(): I18nFunctions<string> {
  const i18n = i18nOf(useApp())
  const route = useRoute()
  const bound = bindFunctions(() => ({ i18n, route }), join)
  return {
    ...bound,
    t: Object.assign(
      ((key: string, ...args: unknown[]) =>
        escapeHtml((bound.t as (key: string, ...args: unknown[]) => string)(key, ...args))) as Translator["t"],
      {
        rich: bound.t.rich,
        dynamic: (key: string, args?: Record<string, unknown>) => escapeHtml(bound.t.dynamic(key, args)),
      },
    ),
    n: (value, options) => escapeHtml(bound.n(value, options)),
    d: (value, options) => escapeHtml(bound.d(value, options)),
  }
}
