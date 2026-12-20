import { queryCollection } from "@hamur/content/server"
import { useTranslation } from "@hamur/i18n/server"
import { defineHandler } from "hamur/server"

export const latestEvents = defineHandler({
  route: "/api/latest",
  method: "GET",
  handler: async (_, { event }) => {
    const { locale } = await useTranslation(event)
    return queryCollection(event, "events").locale(locale.code).limit(10).all()
  },
})
