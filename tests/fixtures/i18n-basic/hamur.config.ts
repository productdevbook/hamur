import i18n from "@hamur/i18n"

export default {
  use: [
    i18n({
      locales: ["en", { code: "fr", language: "fr-FR" }, { code: "ar", language: "ar-EG" }],
      defaultLocale: "en",
      pages: { about: { fr: "/a-propos", ar: "/hawl" } },
    }),
  ],
}
