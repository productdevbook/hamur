import { expect, test } from "bun:test"
import { createActionRunner } from "../app/action-runner.ts"
import { fail, isActionFailure } from "../app/action.ts"
import { createForm } from "../app/form-fields.ts"
import type { StandardSchemaV1 } from "../server/standard-schema.ts"
import { defineHandler } from "./function.ts"

type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false
const same = <T extends true>(): T | void => {}

const schema = <T>(): StandardSchemaV1<unknown, T> => ({
  "~standard": { version: 1, vendor: "test", validate: (value) => ({ value: value as T }) },
})

const conditional = defineHandler({ handler: ({ a }: { a?: string }) => (a ? { a } : fail(400, { message: "empty" })) })
const several = defineHandler({
  async handler({ a }: { a?: string }) {
    if (!a) return fail(404, { message: "gone" })
    if (a === "x") return fail(422, { issues: ["x"] })
    return { a }
  },
})
const checked = defineHandler({
  input: schema<{ a?: string }>(),
  output: schema<{ id: number }>(),
  handler: ({ a }) => (a ? { id: 1 } : fail(400, { message: "empty" })),
})
const declared = defineHandler({
  errors: { 409: schema<{ conflictId: number }>() },
  handler: ({ a }: { a?: string }) => (a ? { a } : fail(400, { message: "empty" })),
})
const bare = defineHandler({ handler: ({ a }: { a?: string }) => (a ? { a } : fail(400)) })
const plain = defineHandler({ handler: ({ a }: { a?: string }) => ({ a }) })

const options = { options: () => ({}), refresh: async () => {} }

test("the failure of an action is typed from what the handler gave fail()", () => {
  const typed = () => {
    const failureOf = <O>(runner: { get(): { failure: O } }) => runner.get().failure
    const one = failureOf(createActionRunner(conditional, options))
    same<Equal<NonNullable<typeof one>["data"], { message: string }>>()
    const many = failureOf(createActionRunner(several, options))
    same<Equal<NonNullable<typeof many>["data"], { message: string } | { issues: string[] }>>()
    const output = failureOf(createActionRunner(checked, options))
    same<Equal<NonNullable<typeof output>["data"], { message: string }>>()
    const errors = failureOf(createActionRunner(declared, options))
    same<Equal<NonNullable<typeof errors>["data"], { message: string }>>()
    const empty = failureOf(createActionRunner(bare, options))
    same<Equal<NonNullable<typeof empty>["data"], undefined>>()
    const thrown = failureOf(createActionRunner(plain, options))
    same<Equal<NonNullable<typeof thrown>["data"], unknown>>()
    const status: number | undefined = one?.status
    return status
  }
  expect(typeof typed).toBe("function")
})

test("the result of a form narrows to the failure with the handler's data", () => {
  const typed = () => {
    const result = createForm(conditional, { app: {} }).result
    if (result && isActionFailure(result)) same<Equal<typeof result.data, { message: string }>>()
  }
  expect(typeof typed).toBe("function")
})
