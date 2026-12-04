import { defineConfig } from "hamur"
import i18n from "@hamur/i18n"

export default defineConfig({
  framework: "html",
  modules: [i18n],
  site: { url: "https://example.com" },
  i18n: {
    locales: ["en", "fr", "de"],
    defaultLocale: "en",
    strategy: "prefix_except_default",
    detect: { redirect: false },
  },
})
