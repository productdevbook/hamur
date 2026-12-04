import { $fetch, type AppContext } from "hamur/app"
import type { PublicUserSession, User } from "../index.ts"

export const SESSION_PATH = "/_hamur/auth/session"

/** What `useUserSession` shows; `ready` is false until the session was read on the server or fetched. */
export interface UserSessionState {
  ready: boolean
  loggedIn: boolean
  user: User | null
  session: PublicUserSession | null
}

/** What `AuthState` hands its children once `ready`. */
export interface AuthStateSlot {
  loggedIn: boolean
  user: User | null
  clear(): Promise<void>
}

export interface AuthStore {
  get(): UserSessionState
  subscribe(listener: () => void): () => void
  fetch(): Promise<void>
  clear(): Promise<void>
}

/** `{ session }` under `auth`, `null` when the server read the cookie and found an empty session; absent when it did not read it. */
export interface AuthPayload {
  session: PublicUserSession | null
}

const stores = new WeakMap<AppContext, AuthStore>()

function stateOf(ready: boolean, found: PublicUserSession | null | undefined): UserSessionState {
  const session = found && Object.keys(found).length ? found : null
  const user = (session?.user as User | undefined) ?? null
  return { ready, loggedIn: user !== null, user, session }
}

/** One store per app context, started from the module payload, so the server render and the hydration read the same state. */
export function authStore(app: AppContext): AuthStore {
  let store = stores.get(app)
  if (store) return store
  const payload = app.modulePayload.auth as AuthPayload | undefined
  let state = stateOf(payload !== undefined, payload?.session)
  let run = 0
  const listeners = new Set<() => void>()
  const set = (next: UserSessionState) => {
    state = next
    for (const listener of [...listeners]) listener()
  }
  store = {
    get: () => state,
    subscribe(listener) {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    },
    async fetch() {
      const current = ++run
      const session = await $fetch<PublicUserSession>(SESSION_PATH, { retry: 0 })
      if (current === run) set(stateOf(true, session))
    },
    async clear() {
      const current = ++run
      await $fetch(SESSION_PATH, { method: "DELETE" })
      if (current === run) set(stateOf(true, null))
    },
  }
  stores.set(app, store)
  return store
}
