import { defineHandler } from "hamur/server"
import { useTranslation } from "@hamur/i18n/server"

export const getApiHello = defineHandler({
  route: "/api/hello",
  method: "GET",
  raw: true,
  async handler(_, { event }) {
    return { message: (await useTranslation(event)).t("api.hello") }
  },
})
