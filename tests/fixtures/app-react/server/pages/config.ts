import { defineHandler, useRuntimeConfig } from "hamur/server"

export const loadConfig = defineHandler({
  method: "GET",
  handler(_input: void, { event }) {
    return { secretLength: String(useRuntimeConfig(event).apiSecret).length }
  },
})
