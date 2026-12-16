import { defineConfig } from "hamur"
import i18n from "@hamur/i18n"

export default defineConfig(() => ({
  framework: "react",
  preset: "static",
  use: [
    i18n({
      locales: ["en", "fr"],
      defaultLocale: "en",
      strategy: "prefix",
    }),
  ],
  site: { url: "https://example.com" },
  prerender: { routes: ["/posts/1", "/posts/2"] },
}))
