import i18n from "@hamur/i18n"
import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "html",
  use: [
    i18n({
      locales: [
        { code: "en", domain: "https://example.com" },
        { code: "fr", language: "fr-FR", domain: "https://example.fr" },
      ],
      defaultLocale: "en",
      pages: { about: { fr: "/a-propos" } },
    }),
  ],
  server: { cache: { statusHeader: true } },
  routeRules: { "/": { isr: 60, prerender: true }, "/cached": { swr: 60 } },
}))
