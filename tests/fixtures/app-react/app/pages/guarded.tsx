import { createError, defineRouteMiddleware } from "hamur/app"

export const meta = {
  middleware: [
    defineRouteMiddleware((to, from, ctx) => {
      if (!ctx.state.get("order"))
        throw createError({ status: 403, message: "The plugins did not run before middleware" })
    }),
  ],
}

export default function Guarded() {
  return <h1>Guarded</h1>
}
