import type { Stage } from "hamur/pipeline"

export const health: Stage = async (request, _ctx, next) => {
  if (new URL(request.url).pathname === "/health") return new Response("ok")
  return next()
}
