import { defineHandler } from "hamur/server"
import { useTranslation } from "@hamur/i18n/server"

export const postApiSaved = defineHandler({
  route: "/api/saved",
  method: "POST",
  raw: true,
  async handler(_, { event }) {
    const french = await useTranslation(event, "fr")
    const { t } = await useTranslation(event)
    return { message: t("api.saved"), french: french.t("api.saved"), code: french.locale.code }
  },
})
