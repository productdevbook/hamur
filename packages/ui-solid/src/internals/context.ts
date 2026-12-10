import { createContext, useContext } from 'solid-js'

/**
 * A part context as 02-adapters (Solid) sets it: `createContext<T | null>(null)`, provided with
 * `<Context value={ctx}>` where `ctx` is one stable object of getters made once per root, read
 * with a hook that throws upstream's text when there is no provider (not Solid's
 * `ContextNotFoundError`).
 */
export function createPartContext<T extends object>(message: string) {
  const Context = createContext<T | null>(null)
  function use(): T {
    const value = useContext(Context)
    if (value === null) {
      throw new Error(message)
    }
    return value
  }
  function useOptional(): T | null {
    return useContext(Context)
  }
  return { Context, use, useOptional }
}
