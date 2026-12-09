/// <reference path="../env.d.ts" />
import { session as configured } from "#hamur/auth/options"
import { singleUse } from "#hamur/auth/single-use"
import { webauthn } from "#hamur/auth/webauthn"
import { definePlugin, defineServer, unseal, useLogger } from "hamur/server"
import { inProcessWarning } from "../single-use.ts"
import { setServerHooks } from "./hooks.ts"
import { withPersonalHeaders } from "./personal.ts"
import { diagnostic, DiagnosticError } from "hamur/server/internal"

export { authSession, authSessionClear } from "./endpoint.ts"
export { atprotoClientMetadata } from "./oauth/atproto-metadata.ts"

export default defineServer({
  plugins: [
    definePlugin(async (server) => {
      setServerHooks(server.hooks)
      server.hooks.hook("beforeResponse", withPersonalHeaders)
      if (import.meta.dev || import.meta.prerender) return
      if (webauthn.used && webauthn.rpID === undefined && !webauthn.listedHosts)
        throw new DiagnosticError(
          "HAMUR_E5120",
          "@hamur/auth: webauthn needs auth.webauthn.rpID or server.allowedHosts in production",
        )
      if (singleUse.inProcess !== undefined)
        useLogger()
          .child({ name: "auth" })
          .warn(diagnostic("HAMUR_W5106", inProcessWarning(singleUse.inProcess)))
      if (configured.password !== undefined) return
      // unseal reads the app key before it reads its input, and throws only when the server has none
      await unseal("").catch(() => {
        throw new DiagnosticError(
          "HAMUR_E5121",
          "@hamur/auth needs HAMUR_KEY (run hamur create-key --env, or set it in the deployment)",
        )
      })
    }),
  ],
})
