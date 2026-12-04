import { addTemplate, type HamurContext } from "hamur/kit"
import type { SingleUseName } from "../single-use.ts"
import type { ResolvedAuthOptions } from "../types.ts"

const SERVER = "@hamur/auth/server"
const HANDLERS = ["webAuthnRegister", "webAuthnAuthenticate"] as const satisfies readonly SingleUseName[]

/** The passkey helpers the app's handlers are written as a call of (`handler: webAuthnRegister({ … })`). */
export function usedHandlers(hamur: HamurContext): SingleUseName[] {
  return HANDLERS.filter((name) =>
    hamur.serverRoutes.some(({ fn }) => fn.handlerImport?.from === SERVER && fn.handlerImport.name === name),
  )
}

/** The relying party the handlers read and the start checks' inputs; the `session` mount's check is `setupSingleUse`'s. */
export function setupWebAuthn(options: ResolvedAuthOptions, hamur: HamurContext): void {
  addTemplate({
    filename: "auth/webauthn",
    getContents: (ctx) => {
      const value = {
        ...options.webauthn,
        used: usedHandlers(ctx).length > 0,
        listedHosts: Array.isArray(ctx.options.server.allowedHosts),
      }
      return `export const webauthn = ${JSON.stringify(value)};\n`
    },
  })
}
