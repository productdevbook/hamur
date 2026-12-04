import { API_KEY, PORT } from "#hamur/env/private"
import { defineHandler } from "hamur/server"

export const info = defineHandler({
  method: "GET",
  route: "/api/info",
  handler: () => ({ port: PORT + 1, keyLength: API_KEY.length, prerendering: import.meta.prerender === true }),
})
