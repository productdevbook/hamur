import { defineConfig } from "hamur"
import i18n from "@hamur/i18n"
import base from "./layers/base/hamur.config.ts"

export default defineConfig(({ dev, test, mode }) => ({
  framework: "vue",
  use: [base(), i18n({ locales: ["en", "fr"], defaultLocale: "en" })],
  app: { head: { title: dev ? "Shop (dev)" : "Shop" } },
  build: { sourcemap: !dev && mode !== "staging" ? "linked" : undefined },
  runtimeConfig: { public: { stagingBanner: mode === "staging", test } },
}))
