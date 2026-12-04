import { createMemo, createSignal, getOwner, onCleanup, onSettled, type Accessor } from "solid-js"
import type { JSX } from "@solidjs/web"
import { useApp } from "@hamur/adapter-solid"
import type { PublicUserSession, User } from "../index.ts"
import { authStore, type AuthStateSlot } from "../runtime/store.ts"
import {
  webAuthn,
  webAuthnSupported,
  type WebAuthnCalls,
  type WebAuthnOptions,
  type WebAuthnUser,
} from "../client/webauthn.ts"

export type { AuthStateSlot }
export type { WebAuthnOptions, WebAuthnUser }

export interface UserSession {
  ready: Accessor<boolean>
  loggedIn: Accessor<boolean>
  user: Accessor<User | null>
  session: Accessor<PublicUserSession | null>
  fetch(): Promise<void>
  clear(): Promise<void>
}

export interface AuthStateProps {
  placeholder?: JSX.Element
  children?: (state: AuthStateSlot) => JSX.Element
}

export function useUserSession(): UserSession {
  const store = authStore(useApp())
  const [state, setState] = createSignal(store.get())
  if (getOwner()) onCleanup(store.subscribe(() => setState(store.get())))
  return {
    ready: () => state().ready,
    loggedIn: () => state().loggedIn,
    user: () => state().user,
    session: () => state().session,
    fetch: store.fetch,
    clear: store.clear,
  }
}

export function AuthState(props: AuthStateProps): JSX.Element {
  const { ready, loggedIn, user, clear } = useUserSession()
  return createMemo(() =>
    ready() ? props.children?.({ loggedIn: loggedIn(), user: user(), clear }) : (props.placeholder ?? null),
  ) as unknown as JSX.Element
}

export interface WebAuthn extends WebAuthnCalls {
  isSupported: Accessor<boolean>
}

export function useWebAuthn(options: WebAuthnOptions): WebAuthn {
  const [isSupported, setSupported] = createSignal(false)
  if (getOwner())
    onSettled(() => {
      setSupported(webAuthnSupported())
    })
  else setSupported(webAuthnSupported())
  return { isSupported, ...webAuthn(options) }
}
