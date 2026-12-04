import { defineConfig } from "hamur"
import i18n from "@hamur/i18n"

export default defineConfig({
  framework: "react",
  preset: "static",
  modules: [i18n],
  site: { url: "https://example.com" },
  i18n: {
    locales: ["en", "fr"],
    defaultLocale: "en",
    strategy: "prefix",
  },
  prerender: { routes: ["/posts/1", "/posts/2"] },
})
