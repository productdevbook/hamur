import { expect, test } from "bun:test"
import type { ConfigShape } from "./registry.ts"

type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false
const same = <_T extends true>() => {}

test("ConfigShape is loose while the interface is empty and exact once filled", () => {
  same<Equal<ConfigShape<{}>, Record<string, unknown>>>()
  same<Equal<ConfigShape<{ theme: { color: string } }>, { theme: { color: string } }>>()
  const loose = { anything: 1 } as ConfigShape<{}>
  const value: unknown = loose.anything
  const filled = { theme: { color: "dark" } } as ConfigShape<{ theme: { color: string } }>
  // @ts-expect-error
  const typo = filled.colour
  expect([value, filled.theme.color, typo]).toEqual([1, "dark", undefined])
})
