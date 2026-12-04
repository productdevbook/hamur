import i18n from "@hamur/i18n"

export default {
  modules: [i18n],
  extends: ["./layers/base"],
  i18n: {
    locales: ["en", { code: "fr", language: "fr-FR" }, { code: "ar", language: "ar-EG" }],
    defaultLocale: "en",
    timeZone: "UTC",
  },
}
