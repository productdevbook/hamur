import { defineConfig } from "hamur"
import i18n from "@hamur/i18n"

export default defineConfig(() => ({
  framework: "react",
  use: [
    i18n({
      locales: ["en", { code: "fr", language: "fr-FR" }],
      defaultLocale: "en",
      pages: { about: { fr: "/a-propos" } },
    }),
  ],
  site: { url: "https://example.com" },
}))
