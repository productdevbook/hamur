type Scoped = <R>(fn: () => R) => R
interface Storage {
  snapshot?: () => Scoped
}
const scope = globalThis as {
  AsyncLocalStorage?: Storage
  process?: { getBuiltinModule?: (id: string) => { AsyncLocalStorage?: Storage } | undefined }
}
const storage = scope.AsyncLocalStorage ?? scope.process?.getBuiltinModule?.("node:async_hooks")?.AsyncLocalStorage

/** Runs `fn` in the async context this module loaded in, so in none of the caller's, such as an open `db.transaction`. */
export const detached: Scoped = storage?.snapshot?.() ?? ((fn) => fn())
