import i18n from "@hamur/i18n"

export default {
  framework: "html",
  preset: "static",
  use: [
    i18n({
      locales: ["en", { code: "fr", language: "fr-FR" }],
      defaultLocale: "en",
      pages: { blog: { fr: false } },
    }),
  ],
  prerender: { routes: ["/blog"] },
  site: { url: "https://example.com" },
}
