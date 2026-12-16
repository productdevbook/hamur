import i18n from "@hamur/i18n"
import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "react",
  buildDir: "generated",
  use: [
    i18n({
      locales: ["en", { code: "fr", language: "fr-FR" }],
      defaultLocale: "en",
      strategy: "no_prefix",
    }),
  ],
  site: { url: "https://k54.test" },
  server: { cache: { statusHeader: true } },
  routeRules: { "/": { prerender: true }, "/about": { headers: { vary: "X-Theme" } }, "/cached": { swr: 60 } },
}))
