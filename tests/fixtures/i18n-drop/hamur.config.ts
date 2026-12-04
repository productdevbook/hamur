import i18n from "@hamur/i18n"

export default {
  framework: "react",
  modules: [i18n],
  site: { url: "https://drop.test" },
  i18n: {
    locales: ["en", { code: "fr", language: "fr-FR" }],
    defaultLocale: "en",
    dropUnusedKeys: true,
  },
}
