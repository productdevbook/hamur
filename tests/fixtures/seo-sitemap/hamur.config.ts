import seo from "@hamur/seo"
import i18n from "@hamur/i18n"
import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "html",
  use: [
    seo({ sitemap: { sources: ["/_sitemap/posts"] } }),
    i18n({
      locales: ["en", { code: "fr", language: "fr-FR" }],
      defaultLocale: "en",
      pages: { about: { fr: "/a-propos" } },
    }),
  ],
  site: { url: "https://example.com" },
}))
