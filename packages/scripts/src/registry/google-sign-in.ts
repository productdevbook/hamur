import { globals, inputSchema, matching } from "../runtime/input-schema.ts"
import type { ScriptRegistryEntry } from "../types.ts"

export interface GoogleSignInInput {
  /** The OAuth client id, `<digits>-<hash>.apps.googleusercontent.com`; `initialize` takes it when its config has none. */
  clientId: string
}

export interface GoogleSignInApi {
  google: {
    accounts: {
      id: {
        initialize(
          config: {
            callback?: (response: { credential: string; select_by: string }) => void
            client_id?: string
          } & Record<string, unknown>,
        ): void
        renderButton(parent: Element, options: Record<string, unknown>): void
        prompt(listener?: (notification: unknown) => void): void
        cancel(): void
        disableAutoSelect(): void
        revoke(hint: string, done?: (response: unknown) => void): void
      }
    }
  }
}

/** Google Identity Services' `gsi/client`; `accounts.id.initialize` gets the entry's `clientId` unless the call sets `client_id`. */
const googleSignIn: ScriptRegistryEntry<GoogleSignInInput, GoogleSignInApi> = {
  name: "googleSignIn",
  schema: /* @__PURE__ */ inputSchema<GoogleSignInInput>({
    clientId: {
      required: true,
      check: (value) =>
        matching(
          value,
          /^[\w.-]+\.apps\.googleusercontent\.com$/,
          "a Google OAuth client id (….apps.googleusercontent.com)",
        ),
    },
  }),
  script: () => ({ src: "https://accounts.google.com/gsi/client", defer: true, crossorigin: false }),
  use({ clientId }) {
    const id = globals(window).google?.accounts?.id
    if (!id) return undefined
    const wrapped = Object.assign(Object.create(id), {
      initialize: (config: Record<string, unknown>) => id.initialize({ client_id: clientId, ...config }),
    })
    return { google: { accounts: { id: wrapped } } }
  },
  trigger: "manual",
  hosts: ["accounts.google.com"],
}

export default googleSignIn
