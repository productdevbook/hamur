import i18n from "@hamur/i18n"

export default {
  framework: "react",
  use: [
    i18n({
      locales: ["en", { code: "fr", language: "fr-FR" }],
      defaultLocale: "en",
    }),
  ],
  site: { url: "https://extract.test" },
}
