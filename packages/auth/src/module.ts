import { defineModule } from "hamur/kit"
import { setupAccessTokens } from "./build/access-tokens.ts"
import { setupClient } from "./build/client.ts"
import { setupEmail } from "./build/email.ts"
import { setupGuards } from "./build/guards.ts"
import { setupOAuth } from "./build/oauth.ts"
import { setupSession } from "./build/session.ts"
import { setupSingleUse } from "./build/single-use.ts"
import { setupWebAuthn } from "./build/webauthn.ts"
import { resolveOptions } from "./options.ts"
import type { AuthConfig } from "./types.ts"

export default defineModule<AuthConfig>({
  meta: { name: "auth", hooks: ["auth:singleUse"] },
  setup(input, hamur) {
    const options = resolveOptions(input)
    setupSession(options, hamur)
    setupClient(options, hamur)
    setupGuards(options, hamur)
    setupOAuth(options, hamur)
    setupWebAuthn(options, hamur)
    setupSingleUse(hamur)
    setupEmail(options, hamur)
    setupAccessTokens(options, hamur)
  },
})
