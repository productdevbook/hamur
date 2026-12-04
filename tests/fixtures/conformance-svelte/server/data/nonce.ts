import { defineMiddleware } from "hamur/app"
import { createNonce } from "hamur/server"

export const c612Nonce = defineMiddleware({
  async server({ event, next }) {
    event.context.nonce = createNonce()
    return next()
  },
})
