import i18n from "@hamur/i18n"
import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "html",
  preset: "static",
  use: [
    i18n({
      locales: ["en", { code: "fr", language: "fr-FR" }],
      defaultLocale: "en",
      strategy: "prefix",
    }),
  ],
  site: { url: "https://example.com" },
}))
