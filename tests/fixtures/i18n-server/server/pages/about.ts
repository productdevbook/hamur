import { defineHandler } from "hamur/server"

export const loadAbout = defineHandler({
  method: "GET",
  handler(_input: void, { event }) {
    return { locale: event.context.locale }
  },
})
