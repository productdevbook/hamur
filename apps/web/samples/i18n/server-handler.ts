import { defineHandler } from "hamur/server"
import { useTranslation } from "@hamur/i18n/server"

export const save = defineHandler({
  route: "/api/save",
  method: "POST",
  async handler(_, { event }) {
    const { t, locale } = await useTranslation(event)
    const french = await useTranslation(event, "fr")
    return { locale: locale.code, message: t("api.saved"), french: french.t("api.saved") }
  },
})
