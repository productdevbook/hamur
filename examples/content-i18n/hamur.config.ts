import { defineConfig } from "hamur"
import i18n from "@hamur/i18n"
import content from "@hamur/content"

export default defineConfig(() => ({
  framework: "html",
  use: [i18n({ locales: ["en", "fr"], defaultLocale: "en", detect: { redirect: false } }), content()],
  site: { url: "https://example.com" },
}))
