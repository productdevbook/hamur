import i18n from "@hamur/i18n"
import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "html",
  preset: "static",
  use: [
    i18n({
      locales: ["en", { code: "fr", language: "fr-FR" }, { code: "ar", language: "ar-EG" }],
      defaultLocale: "en",
      pages: { about: { fr: "/a-propos", ar: "/hawl" } },
    }),
  ],
  prerender: { routes: ["/posts/1", "/feed.xml"] },
  site: { url: "https://example.com" },
  routeRules: { "/account": { noindex: true }, "/fr/account": { noindex: true }, "/ar/account": { noindex: true } },
}))
