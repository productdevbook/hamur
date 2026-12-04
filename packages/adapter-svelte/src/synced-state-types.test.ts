import { expect, test } from "bun:test"
import type * as Svelte from "./index.ts"

type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false

declare const useSyncedState: typeof Svelte.useSyncedState

test("useSyncedState returns an object with a writable value", () => {
  const typed = () => {
    const count = useSyncedState("count", 0)
    const same: [Equal<typeof count, { value: number }>] = [true]
    count.value = 1
    // @ts-expect-error the value has the type of initial
    count.value = "1"
    useSyncedState<{ n: number } | null>("object", null, { room: "a" })
    return same
  }
  expect(typeof typed).toBe("function")
})
