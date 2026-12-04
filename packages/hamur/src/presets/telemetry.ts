import { AsyncLocalStorage } from "node:async_hooks"
import type { LogLevel } from "../log/index.ts"

/** The default log sink of the bun, node, vercel and netlify entries; stdout below `warn`, stderr from `warn`. */
export function writeLine(level: LogLevel, line: string): void {
  ;(level === "warn" || level === "error" || level === "fatal" ? process.stderr : process.stdout).write(`${line}\n`)
}

/** The request context of the bun, node, vercel, netlify and static entries. */
export function asyncContext<T>(): AsyncLocalStorage<T> {
  return new AsyncLocalStorage<T>()
}

type Builtins = {
  process?: { getBuiltinModule?: (id: string) => { AsyncLocalStorage?: typeof AsyncLocalStorage } | undefined }
  AsyncLocalStorage?: typeof AsyncLocalStorage
}

/** The cloudflare entry's async context through `nodejs_compat` (the worker is one module without imports, so it is looked up at run time); none without it. */
export function workersAsyncContext<T>(): AsyncLocalStorage<T> | undefined {
  const scope = globalThis as Builtins
  const Storage = scope.AsyncLocalStorage ?? scope.process?.getBuiltinModule?.("node:async_hooks")?.AsyncLocalStorage
  return Storage ? new Storage<T>() : undefined
}
