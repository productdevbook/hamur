import { defineConfig } from "hamur"
import i18n from "@hamur/i18n"

export default defineConfig({
  framework: "react",
  modules: [i18n],
  site: { url: "https://example.com" },
  i18n: {
    locales: ["en", "es", "es-ar", "fr"],
    defaultLocale: "en",
    fallback: { "es-ar": ["es"] },
    pages: { blog: { fr: false } },
    missingPage: "rewrite",
  },
})
