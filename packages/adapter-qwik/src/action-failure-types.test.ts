import { expect, test } from "bun:test"
import { $ } from "@qwik.dev/core"
import { redirect } from "hamur/app"
import { defineHandler, fail, isActionFailure } from "hamur/server"

declare const api: typeof import("./index.ts")

type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false
const same = <T extends true>(): T | void => {}

const add = defineHandler({ handler: ({ a }: { a?: string }) => (a ? { a } : fail(400, { message: "empty" })) })
const plain = defineHandler({ handler: ({ a }: { a?: string }) => ({ a }) })

test("the state and failure of an action and the result of a form are typed from what the handler gave fail()", () => {
  const typed = () => {
    const action = api.useAction($(add))
    const failure = action.failure
    same<Equal<NonNullable<typeof failure>["data"], { message: string }>>()
    const status: number | undefined = failure?.status
    const state = action.state
    same<Equal<typeof state, { a: string } | undefined>>()
    api.useAction($(add), {
      onSuccess: $((value) => void same<Equal<typeof value, { a: string }>>()),
    })
    const other = api.useAction($(plain)).failure
    same<Equal<NonNullable<typeof other>["data"], unknown>>()
    const result = api.useForm($(add)).result
    if (result && isActionFailure(result)) same<Equal<typeof result.data, { message: string }>>()
    return status
  }
  expect(typeof typed).toBe("function")
})

const leave = defineHandler({ handler: ({ a }: { a?: string }) => (a ? { a } : redirect("/done")) })
const gone = defineHandler({ handler: () => redirect("/done") })
const link = defineHandler({ handler: () => ({ to: "/a", status: 1, external: false, label: "kept" }) })

test("a redirect() a handler returns is no part of what its action and form hold", () => {
  const typed = () => {
    const state = api.useAction($(leave)).state
    same<Equal<typeof state, { a: string } | undefined>>()
    const result = api.useForm($(leave)).result
    same<Equal<typeof result, { a: string } | undefined>>()
    const none = api.useAction($(gone)).state
    same<Equal<typeof none, undefined>>()
    const kept = api.useAction($(link)).state
    same<Equal<typeof kept, { to: string; status: number; external: boolean; label: string } | undefined>>()
  }
  expect(typeof typed).toBe("function")
})
