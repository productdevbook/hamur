import i18n from "@hamur/i18n"

export default {
  framework: "react",
  modules: [i18n],
  site: { url: "https://split.test" },
  i18n: {
    locales: ["en", { code: "fr", language: "fr-FR" }],
    defaultLocale: "en",
    pages: { about: { fr: "/a-propos" } },
    split: "route",
  },
}
