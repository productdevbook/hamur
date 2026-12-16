import i18n from "@hamur/i18n"
import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "react",
  use: [
    i18n({
      locales: ["en", { code: "fr", language: "fr-FR" }],
      defaultLocale: "en",
      pages: { about: { fr: "/a-propos" } },
      split: "route",
    }),
  ],
  site: { url: "https://split.test" },
}))
