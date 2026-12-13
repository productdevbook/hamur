/// <reference path="../env.d.ts" />
import { session as configured } from "#hamur/auth/options"
import { singleUse } from "#hamur/auth/single-use"
import { webauthn } from "#hamur/auth/webauthn"
import { definePlugin, defineServer, unseal, useLogger } from "hamur/server"
import { setServerHooks } from "./hooks.ts"
import { withPersonalHeaders } from "./personal.ts"
import { diagnostic, DiagnosticError } from "hamur/server/internal"
import { HAMUR_E5120 } from "hamur/diagnostics/auth/HAMUR_E5120"
import { HAMUR_W5106 } from "hamur/diagnostics/auth/HAMUR_W5106"
import { HAMUR_E5121 } from "hamur/diagnostics/auth/HAMUR_E5121"

export { authSession, authSessionClear } from "./endpoint.ts"
export { atprotoClientMetadata } from "./oauth/atproto-metadata.ts"

export default defineServer({
  plugins: [
    definePlugin(async (server) => {
      setServerHooks(server.hooks)
      server.hooks.hook("beforeResponse", withPersonalHeaders)
      if (import.meta.dev || import.meta.prerender) return
      if (webauthn.used && webauthn.rpID === undefined && !webauthn.listedHosts)
        throw new DiagnosticError(HAMUR_E5120, {})
      if (singleUse.inProcess !== undefined)
        useLogger()
          .child({ name: "auth" })
          .warn(diagnostic(HAMUR_W5106, { driver: singleUse.inProcess }))
      if (configured.password !== undefined) return
      // unseal reads the app key before it reads its input, and throws only when the server has none
      await unseal("").catch(() => {
        throw new DiagnosticError(HAMUR_E5121, {})
      })
    }),
  ],
})
