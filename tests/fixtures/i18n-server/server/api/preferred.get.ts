import { defineHandler } from "hamur/server"
import { preferredLocale, preferredLocaleList } from "@hamur/i18n/server"

export const getApiPreferred = defineHandler({
  route: "/api/preferred",
  method: "GET",
  handler(_, { event }) {
    return {
      list: preferredLocaleList(event).map((locale) => locale.code),
      first: preferredLocale(event)?.code ?? null,
    }
  },
})
