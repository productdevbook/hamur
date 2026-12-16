import i18n from "@hamur/i18n"
import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "svelte",
  use: [
    i18n({
      locales: ["en", { code: "fr", language: "fr-FR" }, { code: "ar", language: "ar-EG" }],
      defaultLocale: "en",
      pages: { about: { fr: "/a-propos", ar: "/hawl" } },
      timeZone: "Pacific/Auckland",
    }),
  ],
  site: { url: "https://k54.test" },
}))
