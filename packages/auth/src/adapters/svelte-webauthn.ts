import { webAuthn, webAuthnSupported, type WebAuthnCalls, type WebAuthnOptions } from "../client/webauthn.ts"

/** `isSupported` is a store in Svelte's contract (`$isSupported`): `false` first, so the server render and the hydration agree, then the browser's answer. */
export interface WebAuthn extends WebAuthnCalls {
  isSupported: { subscribe(run: (supported: boolean) => void): () => void }
}

export function useWebAuthn(options: WebAuthnOptions): WebAuthn {
  return {
    isSupported: {
      subscribe(run) {
        let live = true
        run(false)
        queueMicrotask(() => live && run(webAuthnSupported()))
        return () => void (live = false)
      },
    },
    ...webAuthn(options),
  }
}
