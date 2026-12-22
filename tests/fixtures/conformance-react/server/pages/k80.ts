import { defineMiddleware } from "hamur/app"
import { defineHandler } from "hamur/server"

const withUser = defineMiddleware({
  server({ next }) {
    const name = "ada"
    return next({
      context: { user: { name, token: "k80-secret-token", side: "server", greet: () => `hi ${name}` } },
    })
  },
})

export const loadK80 = defineHandler({
  method: "GET",
  middleware: [withUser],
  handler: (_input, { context: { user } }) => ({ user: user.name, greeting: user.greet(), side: user.side }),
})
