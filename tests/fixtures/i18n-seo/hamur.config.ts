import i18n from "@hamur/i18n"

export default {
  framework: "html",
  preset: "static",
  modules: [i18n],
  prerender: { routes: ["/posts/1", "/feed.xml"] },
  site: { url: "https://example.com" },
  i18n: {
    locales: ["en", { code: "fr", language: "fr-FR" }, { code: "ar", language: "ar-EG" }],
    defaultLocale: "en",
    pages: { about: { fr: "/a-propos", ar: "/hawl" } },
  },
}
