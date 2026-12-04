import i18n from "@hamur/i18n"

export default {
  framework: "angular",
  modules: [i18n],
  site: { url: "https://k54.test" },
  i18n: {
    locales: ["en", { code: "fr", language: "fr-FR" }, { code: "ar", language: "ar-EG" }],
    defaultLocale: "en",
    pages: { about: { fr: "/a-propos", ar: "/hawl" } },
    timeZone: "Pacific/Auckland",
  },
}
