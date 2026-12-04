import i18n from "@hamur/i18n"

export default {
  framework: "react",
  buildDir: "generated",
  modules: [i18n],
  site: { url: "https://k54.test" },
  server: { cache: { statusHeader: true } },
  routeRules: { "/": { prerender: true }, "/about": { headers: { vary: "X-Theme" } }, "/cached": { swr: 60 } },
  i18n: {
    locales: ["en", { code: "fr", language: "fr-FR" }],
    defaultLocale: "en",
    strategy: "no_prefix",
  },
}
