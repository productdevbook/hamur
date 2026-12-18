import { defineHandler } from "hamur/server"
import { localePath } from "@hamur/i18n/server"

export const aboutPages = defineHandler({
  route: "/api/about-pages",
  method: "GET",
  async handler(_, { event }) {
    return { en: await localePath(event, "/about", "en"), fr: await localePath(event, "/about", "fr") }
  },
})
