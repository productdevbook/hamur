import { defineServer } from "hamur/server"
import { defaultPipeline } from "hamur/pipeline"

export default defineServer({
  fetch: (request, ctx) =>
    new URL(request.url).pathname === "/health" ? new Response("ok") : defaultPipeline(request, ctx),
})
