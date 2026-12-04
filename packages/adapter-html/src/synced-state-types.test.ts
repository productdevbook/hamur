import { expect, test } from "bun:test"
import { useSyncedState } from "./index.ts"

type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false

test("useSyncedState returns { get, set, subscribe }", () => {
  const typed = () => {
    const count = useSyncedState("count", 0)
    const same: [
      Equal<ReturnType<typeof count.get>, number>,
      Equal<Parameters<typeof count.set>, [value: number]>,
      Equal<ReturnType<typeof count.subscribe>, () => void>,
    ] = [true, true, true]
    count.set(1)
    // @ts-expect-error the value has the type of initial
    count.set("1")
    count.subscribe((value: number) => void value)
    return same
  }
  expect(typeof typed).toBe("function")
})
