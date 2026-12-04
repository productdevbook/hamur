import { createElement, Fragment, useMemo, useSyncExternalStore, type ReactNode } from "react"
import { useApp } from "@hamur/adapter-react"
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
  placeholder?: ReactNode
  children?: (state: AuthStateSlot) => ReactNode
}

export function useUserSession(): UserSession {
  const store = authStore(useApp())
  const state = useSyncExternalStore(store.subscribe, store.get, store.get)
  return useMemo(() => ({ ...state, fetch: store.fetch, clear: store.clear }), [state, store])
}

export function AuthState({ placeholder = null, children }: AuthStateProps): ReactNode {
  const { ready, loggedIn, user, clear } = useUserSession()
  return createElement(Fragment, null, ready ? children?.({ loggedIn, user, clear }) : placeholder)
}

const never = () => () => {}

export interface WebAuthn extends WebAuthnCalls {
  isSupported: boolean
}

export function useWebAuthn({ registerEndpoint, authenticateEndpoint }: WebAuthnOptions): WebAuthn {
  const isSupported = useSyncExternalStore(never, webAuthnSupported, () => false)
  const calls = useMemo(
    () => webAuthn({ registerEndpoint, authenticateEndpoint }),
    [registerEndpoint, authenticateEndpoint],
  )
  return useMemo(() => ({ isSupported, ...calls }), [isSupported, calls])
}
