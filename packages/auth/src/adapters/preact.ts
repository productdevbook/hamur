import { createElement, Fragment, type ComponentChildren, type VNode } from "preact"
import { useEffect, useMemo, useState } from "preact/hooks"
import { useApp } from "@hamur/adapter-preact"
import { authStore, type AuthStateSlot, type UserSessionState } from "../runtime/store.ts"
import {
  webAuthn,
  webAuthnSupported,
  type WebAuthnCalls,
  type WebAuthnOptions,
  type WebAuthnUser,
} from "../client/webauthn.ts"

export type { AuthStateSlot, UserSessionState }
export type { WebAuthnOptions, WebAuthnUser }

export interface UserSession extends UserSessionState {
  fetch(): Promise<void>
  clear(): Promise<void>
}

export interface AuthStateProps {
  placeholder?: ComponentChildren
  children?: (state: AuthStateSlot) => ComponentChildren
}

export function useUserSession(): UserSession {
  const store = authStore(useApp())
  const [state, setState] = useState(store.get())
  useEffect(() => {
    setState(store.get())
    return store.subscribe(() => setState(store.get()))
  }, [store])
  return useMemo(() => ({ ...state, fetch: store.fetch, clear: store.clear }), [state, store])
}

export function AuthState({ placeholder = null, children }: AuthStateProps): VNode {
  const { ready, loggedIn, user, clear } = useUserSession()
  return createElement(Fragment, null, ready ? children?.({ loggedIn, user, clear }) : placeholder)
}

export interface WebAuthn extends WebAuthnCalls {
  isSupported: boolean
}

export function useWebAuthn({ registerEndpoint, authenticateEndpoint }: WebAuthnOptions): WebAuthn {
  const [isSupported, setSupported] = useState(false)
  useEffect(() => setSupported(webAuthnSupported()), [])
  const calls = useMemo(
    () => webAuthn({ registerEndpoint, authenticateEndpoint }),
    [registerEndpoint, authenticateEndpoint],
  )
  return useMemo(() => ({ isSupported, ...calls }), [isSupported, calls])
}
