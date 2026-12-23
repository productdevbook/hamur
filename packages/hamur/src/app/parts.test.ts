import { expect, test } from "bun:test"

// Under a query of its own the module holds no part, as on an island page that brought none.
const alone: string = "./parts.ts?alone"
const { partOf } = (await import(alone)) as typeof import("./parts.ts")

test("a part an island page did not load is named with what an app's author takes it from", () => {
  expect(() => partOf("head")).toThrow('did not load "head" of the app')
  expect(() => partOf("head")).toThrow("Take the app from useApp()")
  expect(() => partOf("head")).not.toThrow(/wholeApp|hamur\/adapter/)
})
