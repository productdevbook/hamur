import { useApp } from "@hamur/adapter-svelte"
import { authStore, type UserSessionState } from "../runtime/store.ts"

/** A store in Svelte's contract (`$session.user`), with the two actions beside `subscribe`. */
export interface UserSession {
  subscribe(run: (state: UserSessionState) => void): () => void
  fetch(): Promise<void>
  clear(): Promise<void>
}

export function useUserSession(): UserSession {
  const store = authStore(useApp())
  return {
    subscribe(run) {
      run(store.get())
      return store.subscribe(() => run(store.get()))
    },
    fetch: store.fetch,
    clear: store.clear,
  }
}
