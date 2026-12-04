import i18n from "@hamur/i18n"

export default {
  framework: "html",
  preset: "static",
  modules: [i18n],
  prerender: { routes: ["/blog"] },
  site: { url: "https://example.com" },
  i18n: {
    locales: ["en", { code: "fr", language: "fr-FR" }],
    defaultLocale: "en",
    pages: { blog: { fr: false } },
  },
}
