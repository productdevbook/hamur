import i18n from "@hamur/i18n"

export default {
  framework: "react",
  use: [
    i18n({
      locales: [
        "en",
        { code: "fr", language: "fr-FR" },
        { code: "es", language: "es-ES" },
        { code: "de", language: "de-DE" },
      ],
      defaultLocale: "en",
      catalog: "server/i18n/catalog.ts",
    }),
  ],
}
