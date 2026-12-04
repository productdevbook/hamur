import { defineConfig } from "hamur"
import i18n from "@hamur/i18n"

export default defineConfig({
  framework: "react",
  modules: [i18n],
  i18n: {
    locales: ["en", "fr"],
    defaultLocale: "en",
    dropUnusedKeys: true,
    keepKeys: ["status.*"],
  },
})
