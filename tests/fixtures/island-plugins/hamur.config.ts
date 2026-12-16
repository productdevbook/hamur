import content from "@hamur/content"
import i18n from "@hamur/i18n"
import seo from "@hamur/seo"
import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "react",
  islands: true,
  use: [
    i18n({
      locales: ["en", { code: "fr", language: "fr-FR" }],
      defaultLocale: "en",
      strategy: "prefix_except_default",
    }),
    content({ search: { collections: ["docs"] } }),
    seo({ schemaOrg: true }),
  ],
  site: { url: "https://island-plugins.test", name: "Island plugins" },
}))
