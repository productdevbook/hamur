import content from "@hamur/content"
import i18n from "@hamur/i18n"
import seo from "@hamur/seo"

export default {
  framework: "react",
  islands: true,
  modules: [i18n, content, seo],
  site: { url: "https://island-plugins.test", name: "Island plugins" },
  i18n: {
    locales: ["en", { code: "fr", language: "fr-FR" }],
    defaultLocale: "en",
    strategy: "prefix_except_default",
  },
  content: { search: { collections: ["docs"] } },
  seo: { schemaOrg: true },
}
