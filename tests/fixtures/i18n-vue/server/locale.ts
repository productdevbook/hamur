import { useTranslation } from "@hamur/i18n/server"
import { defineHandler } from "hamur/server"

export const getLocale = defineHandler({
  method: "GET",
  async handler(_input: void, { event }) {
    return { code: (await useTranslation(event)).locale.code }
  },
})
