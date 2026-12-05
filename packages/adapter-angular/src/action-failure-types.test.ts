import { expect, test } from "bun:test"
import { defineHandler, fail, isActionFailure } from "hamur/server"

declare const api: typeof import("./index.ts")

type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false
const same = <T extends true>(): T | void => {}

const add = defineHandler({ handler: ({ a }: { a?: string }) => (a ? { a } : fail(400, { message: "empty" })) })
const plain = defineHandler({ handler: ({ a }: { a?: string }) => ({ a }) })

test("the failure of an action and the result of a form are typed from what the handler gave fail()", () => {
  const typed = () => {
    const action = api.injectAction(add)
    const failure = action.failure()
    same<Equal<NonNullable<typeof failure>["data"], { message: string }>>()
    const status: number | undefined = failure?.status
    const other = api.injectAction(plain).failure()
    same<Equal<NonNullable<typeof other>["data"], unknown>>()
    const result = api.injectForm(add).result()
    if (result && isActionFailure(result)) same<Equal<typeof result.data, { message: string }>>()
    return status
  }
  expect(typeof typed).toBe("function")
})
