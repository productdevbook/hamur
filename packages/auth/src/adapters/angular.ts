import {
  Component,
  DestroyRef,
  afterNextRender,
  assertInInjectionContext,
  computed,
  inject,
  signal,
  type Signal,
} from "@angular/core"
import { injectApp } from "@hamur/adapter-angular"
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
  ready: Signal<boolean>
  loggedIn: Signal<boolean>
  user: Signal<User | null>
  session: Signal<PublicUserSession | null>
  fetch(): Promise<void>
  clear(): Promise<void>
}

/** The session of the app the injector belongs to, one per request on the server; the listener ends with the injector. */
export function injectUserSession(): UserSession {
  assertInInjectionContext(injectUserSession)
  const store = authStore(injectApp())
  const state = signal(store.get())
  inject(DestroyRef).onDestroy(store.subscribe(() => state.set(store.get())))
  return {
    ready: computed(() => state().ready),
    loggedIn: computed(() => state().loggedIn),
    user: computed(() => state().user),
    session: computed(() => state().session),
    fetch: store.fetch,
    clear: store.clear,
  }
}

/**
 * `<hamur-auth-state #auth>@if (auth.loggedIn()) { … } @else { … }</hamur-auth-state>`: the content once the session is read,
 * the `[placeholder]` content until then.
 */
@Component({
  selector: "hamur-auth-state",
  template: `@if (ready()) {
      <ng-content />
    } @else {
      <ng-content select="[placeholder]" />
    }`,
})
export class AuthState {
  private readonly session = injectUserSession()
  readonly ready = this.session.ready
  readonly loggedIn = this.session.loggedIn
  readonly user = this.session.user
  readonly clear = this.session.clear
}

export interface WebAuthn extends WebAuthnCalls {
  isSupported: Signal<boolean>
}

/** `isSupported` is false in the server render and until the first render in the browser, so hydration agrees. */
export function injectWebAuthn(options: WebAuthnOptions): WebAuthn {
  assertInInjectionContext(injectWebAuthn)
  const isSupported = signal(false)
  afterNextRender(() => isSupported.set(webAuthnSupported()))
  return { isSupported: isSupported.asReadonly(), ...webAuthn(options) }
}
