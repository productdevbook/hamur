import { expect, test } from "bun:test"
import type { Accessor, Setter } from "solid-js"
import { useSyncedState } from "./index.ts"

type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false

test("useSyncedState returns [Accessor, Setter]", () => {
  const typed = () => {
    const [count, setCount] = useSyncedState("count", 0)
    const same: [Equal<typeof count, Accessor<number>>, Equal<typeof setCount, Setter<number>>] = [true, true]
    setCount(1)
    // @ts-expect-error the value has the type of initial
    setCount("1")
    useSyncedState<{ n: number } | null>("object", null, { room: "a" })
    return same
  }
  expect(typeof typed).toBe("function")
})
