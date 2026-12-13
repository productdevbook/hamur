import i18n from "@hamur/i18n"

export default {
  framework: "react",
  experimental: { islands: true },
  modules: [i18n],
  site: { url: "https://islands.test" },
  i18n: {
    locales: ["en", { code: "fr", language: "fr-FR" }],
    defaultLocale: "en",
    pages: { "products-id": { fr: "/produits/:id" } },
  },
}
