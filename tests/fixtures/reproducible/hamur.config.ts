import i18n from "@hamur/i18n"
import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "react",
  use: [i18n({ locales: ["en", "fr"], defaultLocale: "en" })],
  build: { sourcemap: "external", ...(process.env.REPRODUCIBLE_MINIFY === "0" ? { minify: false } : {}) },
}))
