import { defineConfig } from "hamur"
import i18n from "@hamur/i18n"

export default defineConfig(() => ({
  framework: "react",
  use: [
    i18n({
      locales: ["en", "fr"],
      defaultLocale: "en",
      catalog: "server/i18n/catalog.ts",
    }),
  ],
}))
