import {
  computed,
  defineComponent,
  getCurrentInstance,
  getCurrentScope,
  onMounted,
  onScopeDispose,
  shallowRef,
  type Ref,
  type ComputedRef,
  type SlotsType,
  type VNode,
} from "vue"
import { useApp } from "@hamur/adapter-vue"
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
  ready: ComputedRef<boolean>
  loggedIn: ComputedRef<boolean>
  user: ComputedRef<User | null>
  session: ComputedRef<PublicUserSession | null>
  fetch(): Promise<void>
  clear(): Promise<void>
}

export function useUserSession(): UserSession {
  const store = authStore(useApp())
  const state = shallowRef(store.get())
  if (getCurrentScope()) onScopeDispose(store.subscribe(() => (state.value = store.get())))
  return {
    ready: computed(() => state.value.ready),
    loggedIn: computed(() => state.value.loggedIn),
    user: computed(() => state.value.user),
    session: computed(() => state.value.session),
    fetch: store.fetch,
    clear: store.clear,
  }
}

export const AuthState = defineComponent({
  name: "AuthState",
  slots: Object as SlotsType<{ default?: (state: AuthStateSlot) => VNode[]; placeholder?: () => VNode[] }>,
  setup(_, { slots }) {
    const { ready, loggedIn, user, clear } = useUserSession()
    return () =>
      ready.value ? slots.default?.({ loggedIn: loggedIn.value, user: user.value, clear }) : slots.placeholder?.()
  },
})

export interface WebAuthn extends WebAuthnCalls {
  isSupported: Readonly<Ref<boolean>>
}

export function useWebAuthn(options: WebAuthnOptions): WebAuthn {
  const isSupported = shallowRef(false)
  if (getCurrentInstance()) onMounted(() => (isSupported.value = webAuthnSupported()))
  else isSupported.value = webAuthnSupported()
  return { isSupported, ...webAuthn(options) }
}
