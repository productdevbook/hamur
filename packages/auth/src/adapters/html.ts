import { useApp } from "@hamur/adapter-html"
import { authStore, type UserSessionState } from "../runtime/store.ts"
import {
  webAuthn,
  webAuthnSupported,
  type WebAuthnCalls,
  type WebAuthnOptions,
  type WebAuthnUser,
} from "../client/webauthn.ts"

export type { UserSessionState }
export type { WebAuthnOptions, WebAuthnUser }

/** The server's values: an html page does not re-render on the client, so `fetch()` and `clear()` reload; `ready` is false when the server did not read the session. */
export interface UserSession extends UserSessionState {
  fetch(): Promise<void>
  clear(): Promise<void>
}

export function useUserSession(): UserSession {
  const store = authStore(useApp())
  return {
    ...store.get(),
    fetch: async () => location.reload(),
    clear: async () => {
      await store.clear()
      location.reload()
    },
  }
}

export interface WebAuthn extends WebAuthnCalls {
  isSupported: boolean
}

/** `isSupported` is read when called: an html page has no client render, so call it from a handler or after `app:mounted`. */
export function useWebAuthn(options: WebAuthnOptions): WebAuthn {
  return { isSupported: webAuthnSupported(), ...webAuthn(options) }
}
