import i18n from "@hamur/i18n"

export default {
  framework: "html",
  preset: "static",
  modules: [i18n],
  site: { url: "https://example.com" },
  i18n: {
    locales: ["en", { code: "fr", language: "fr-FR" }],
    defaultLocale: "en",
    strategy: "prefix",
  },
}
