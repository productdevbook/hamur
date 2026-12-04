import { defineConfig } from "hamur"
import i18n from "@hamur/i18n"

export default defineConfig({
  framework: "react",
  modules: [i18n],
  site: { url: "https://example.com" },
  i18n: {
    locales: ["en", { code: "fr", language: "fr-FR" }, { code: "ar", language: "ar-EG" }],
    defaultLocale: "en",
    strategy: "prefix_except_default",
    detect: { cookie: "hamur_locale", redirect: "root" },
    pages: { about: { fr: "/a-propos", ar: "/hawl" } },
    timeZone: "UTC",
    fallback: "default",
  },
})
