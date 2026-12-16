import i18n from "@hamur/i18n"
import base from "./layers/base/hamur.config.ts"

export default {
  use: [
    base(),
    i18n({
      locales: ["en", { code: "fr", language: "fr-FR" }, { code: "ar", language: "ar-EG" }],
      defaultLocale: "en",
      timeZone: "UTC",
    }),
  ],
}
