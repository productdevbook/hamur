import { createNonce, defineMiddleware, setHeader } from "hamur/server"

export const csp = defineMiddleware(({ event }) => {
  const nonce = createNonce()
  event.context.nonce = nonce
  setHeader(event, "content-security-policy", `script-src 'nonce-${nonce}' 'strict-dynamic'`)
})
