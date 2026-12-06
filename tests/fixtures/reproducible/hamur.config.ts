import i18n from "@hamur/i18n"

export default {
  framework: "react",
  modules: [i18n],
  i18n: { locales: ["en", "fr"], defaultLocale: "en" },
  build: { sourcemap: "external", ...(process.env.REPRODUCIBLE_MINIFY === "0" ? { minify: false } : {}) },
}
