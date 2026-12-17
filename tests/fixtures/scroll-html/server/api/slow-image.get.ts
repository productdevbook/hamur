import { defineHandler } from "hamur/server"

export const getSlowImage = defineHandler({
  route: "/api/slow-image",
  method: "GET",
  raw: true,
  async handler() {
    await new Promise((resolve) => setTimeout(resolve, 400))
    return new Response('<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>', {
      headers: { "content-type": "image/svg+xml", "cache-control": "no-store" },
    })
  },
})
