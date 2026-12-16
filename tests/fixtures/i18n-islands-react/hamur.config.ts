import i18n from "@hamur/i18n"
import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "react",
  islands: true,
  use: [
    i18n({
      locales: ["en", { code: "fr", language: "fr-FR" }],
      defaultLocale: "en",
      pages: { "products-id": { fr: "/produits/:id" } },
    }),
  ],
  site: { url: "https://islands.test" },
}))
