import type { AdminTranslation } from "../src/server/admin/translations.ts"
import { button, el } from "./dom.ts"

export interface TranslationsContext {
  doc: Document
  /** The URL of an entry of the collection. */
  href(id: string): string
  open(id: string): void
  /** Makes the translation of the open entry in a locale that has none. */
  translate(locale: string): void
  /** Takes a translation out of the trash at its `version`. */
  restore(id: string, version: number): void
}

/** The open entry as its last write left it. */
export interface OpenEntry {
  id: string | undefined
  status: string
}

const textOf = ({ state, source, outdated, removed }: AdminTranslation) =>
  [
    state,
    ...(source ? ["source"] : []),
    ...(outdated ? ["out of date"] : []),
    ...(removed ? ["no longer a locale"] : []),
  ].join(" · ")

/** The entry in each locale: its state, a link to it and, where it is missing, the button that starts it. Nothing in an app without `@hamur/i18n`. */
export function translationsList(ctx: TranslationsContext): {
  element: HTMLElement
  show(translations: readonly AdminTranslation[] | undefined, entry: OpenEntry): void
} {
  const { doc } = ctx
  const list = el(doc, "ul", { class: "cms-translations" })
  const element = el(doc, "section", { "aria-label": "Translations" }, [el(doc, "h2", {}, ["Translations"]), list])
  element.hidden = true

  const lineOf = (translation: AdminTranslation, open: OpenEntry) => {
    const { locale, id, trashed } = translation
    const name = el(doc, "strong", {}, [locale])
    if (trashed)
      return el(doc, "li", { "data-locale": locale }, [
        name,
        " in the trash ",
        button(doc, `Restore ${locale}`, () => ctx.restore(trashed.id, trashed.version)).element,
      ])
    if (translation.state === "missing")
      return el(doc, "li", { "data-locale": locale }, [
        name,
        " missing ",
        button(doc, `Translate to ${locale}`, () => ctx.translate(locale)).element,
      ])
    const own = id !== undefined && id === open.id
    const state = textOf(own ? { ...translation, state: open.status as AdminTranslation["state"] } : translation)
    if (own || id === undefined)
      return el(doc, "li", { "data-locale": locale, ...(own ? { "aria-current": "true" } : {}) }, [name, ` ${state}`])
    const link = el(doc, "a", { href: ctx.href(id) }, [name])
    link.addEventListener("click", (event) => {
      event.preventDefault()
      ctx.open(id)
    })
    return el(doc, "li", { "data-locale": locale }, [link, ` ${state}`])
  }

  return {
    element,
    show(translations, entry) {
      element.hidden = !translations
      list.replaceChildren(...(translations ?? []).map((translation) => lineOf(translation, entry)))
    },
  }
}
