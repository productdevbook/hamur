import { defineCatalog } from "@hamur/i18n/server"

const calls: Record<string, number> = ((
  globalThis as { __i18nRemoteCalls?: Record<string, number> }
).__i18nRemoteCalls ??= {})

const MESSAGES: Record<string, Record<string, string>> = {
  en: { "promo.title": "Deal of the day" },
  fr: { "home.title": "Accueil du CMS", "promo.title": "Offre du jour" },
  de: { "promo.title": "Angebot des Tages" },
}

export default defineCatalog({
  ttl: 300,
  async load(code) {
    calls[code] = (calls[code] ?? 0) + 1
    if (code === "es") throw new Error("CMS is down")
    if (code === "de") await new Promise((resolve) => setTimeout(resolve, 50))
    return MESSAGES[code] ?? {}
  },
})
