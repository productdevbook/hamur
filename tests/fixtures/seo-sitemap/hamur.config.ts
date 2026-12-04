import seo from "@hamur/seo"
import i18n from "@hamur/i18n"

export default {
  framework: "html",
  modules: [seo, i18n],
  site: { url: "https://example.com" },
  i18n: {
    locales: ["en", { code: "fr", language: "fr-FR" }],
    defaultLocale: "en",
    pages: { about: { fr: "/a-propos" } },
  },
  seo: { sitemap: { sources: ["/_sitemap/posts"] } },
}
