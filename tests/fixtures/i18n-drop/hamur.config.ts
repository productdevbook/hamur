import i18n from "@hamur/i18n"
import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "react",
  use: [
    i18n({
      locales: ["en", { code: "fr", language: "fr-FR" }],
      defaultLocale: "en",
      dropUnusedKeys: true,
    }),
  ],
  site: { url: "https://drop.test" },
}))
