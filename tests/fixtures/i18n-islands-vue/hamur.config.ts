import i18n from "@hamur/i18n"

export default {
  framework: "vue",
  islands: true,
  use: [
    i18n({
      locales: ["en", { code: "fr", language: "fr-FR" }],
      defaultLocale: "en",
      pages: { "products-id": { fr: "/produits/:id" } },
    }),
  ],
  site: { url: "https://islands.test" },
}
