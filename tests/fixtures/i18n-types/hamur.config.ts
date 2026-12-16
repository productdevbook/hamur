import i18n from "@hamur/i18n"
import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "html",
  buildDir: "generated",
  use: [
    i18n({
      locales: ["en", { code: "fr", language: "fr-FR" }, { code: "ar", language: "ar-EG" }],
      defaultLocale: "en",
    }),
  ],
}))
