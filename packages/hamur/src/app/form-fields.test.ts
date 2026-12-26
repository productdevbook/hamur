import { expect, test } from "bun:test"
import { fail, type ActionFailure } from "./action.ts"
import { createActionRunner, runFunctionForm } from "./action-runner.ts"
import { createError } from "./error.ts"
import { createForm, nameOf, type FieldsOf } from "./form-fields.ts"
import { formToObject } from "./form.ts"
import type { Handler } from "./server-function.ts"
import { diagnostic } from "../shared/diagnostic-link.ts"

const tick = () => new Promise((resolve) => setTimeout(resolve, 0))

const handler = <I, O>(id: string) =>
  Object.assign(() => new Promise<O>(() => {}), {
    id,
    url: `/_hamur/fn/${id}`,
    method: "POST" as const,
  }) as unknown as Handler<I, O>

const failure = (key?: string) => ({
  handlerState: {
    id: "todos",
    ...(key !== undefined ? { instance: key } : {}),
    error: {
      status: 400,
      message: "Invalid",
      data: {
        issues: [
          { path: ["title"], message: "Required" },
          { path: ["info", "height"], message: "Too tall" },
          { path: ["tags", 1], message: "Bad tag" },
        ],
        values: { title: "kept", info: { height: 300 }, tags: ["a", "b"], agree: true, plan: "pro", kind: ["x", "y"] },
      },
    },
  },
})

const formOf = (submitted: { handlerState?: unknown } = {}) =>
  createForm(handler<unknown, unknown>("todos"), { app: {}, submitted: () => submitted })

test("nameOf prefixes number and boolean fields and decodes through formToObject", () => {
  expect(nameOf(["info", "height"], "number")).toBe("n:info.height")
  expect(nameOf(["tags", 0, "label"])).toBe("tags[0].label")
  expect(nameOf(["agree"], "boolean")).toBe("b:agree")
  const form = new FormData()
  form.set(nameOf(["info", "height"], "number"), "180")
  expect(formToObject(form)).toEqual({ info: { height: 180 } })
})

test("after a failed result as('text') carries aria-invalid and the posted value", () => {
  const { fields } = formOf(failure())
  expect(fields.title!.as("text")).toEqual({ name: "title", type: "text", value: "kept", "aria-invalid": "true" })
  expect(fields.plan!.as("text")).toEqual({ name: "plan", type: "text", value: "pro" })
  expect(fields.info!.height!.as("number")).toEqual({
    name: "n:info.height",
    type: "number",
    value: "300",
    "aria-invalid": "true",
  })
})

test("issues() are the field's own, allIssues() include the ones below, a symbol-free path matches 0 and '0'", () => {
  const { fields } = formOf(failure())
  expect(fields.info!.issues()).toEqual([])
  expect(fields.info!.allIssues().map((issue) => issue.message)).toEqual(["Too tall"])
  expect(fields.tags![1]!.issues().map((issue) => issue.message)).toEqual(["Bad tag"])
  expect(fields.tags![0]!.issues()).toEqual([])
  expect(fields.tags!.allIssues()).toHaveLength(1)
  expect(fields.tags![1]!.as("text")).toEqual({ name: "tags[1]", type: "text", value: "b", "aria-invalid": "true" })
})

test("select and textarea carry no type; password and file carry no value; submit takes the given value", () => {
  const { fields } = formOf(failure())
  expect(fields.plan!.as("select")).toEqual({ name: "plan", value: "pro" })
  expect(fields.title!.as("textarea")).toEqual({ name: "title", value: "kept", "aria-invalid": "true" })
  expect(fields.title!.as("password")).toEqual({ name: "title", type: "password", "aria-invalid": "true" })
  expect(fields.title!.as("file")).toEqual({ name: "title", type: "file", "aria-invalid": "true" })
  expect(fields.go!.as("submit", "Save")).toEqual({ name: "go", type: "submit", value: "Save" })
})

test("checkbox and radio: boolean checkbox without value, checked by value or array membership", () => {
  const { fields } = formOf(failure())
  expect(fields.agree!.as("checkbox")).toEqual({ name: "b:agree", type: "checkbox", checked: true })
  expect(fields.other!.as("checkbox")).toEqual({ name: "b:other", type: "checkbox", checked: false })
  expect(fields.kind!.as("checkbox", "x")).toEqual({ name: "kind", type: "checkbox", value: "x", checked: true })
  expect(fields.kind!.as("checkbox", "z")).toEqual({ name: "kind", type: "checkbox", value: "z", checked: false })
  expect(fields.plan!.as("radio", "pro")).toEqual({ name: "plan", type: "radio", value: "pro", checked: true })
  expect(fields.plan!.as("radio", "free")).toEqual({ name: "plan", type: "radio", value: "free", checked: false })
})

test("as() decides the name of a field", () => {
  const { fields } = formOf()
  expect(fields.free!.as("range").name).toBe("n:free")
  expect(fields.free!.as("checkbox").name).toBe("b:free")
  expect(fields.free!.as("checkbox", "v").name).toBe("free")
})

test("set() wins over the posted value and tells the adapter", () => {
  let changed = 0
  const form = formOf(failure())
  form.subscribe(() => changed++)
  const { fields } = form
  expect(fields.title!.value()).toBe("kept")
  fields.title!.set("typed")
  expect(fields.title!.value()).toBe("typed")
  expect(fields.title!.as("text").value).toBe("typed")
  expect(fields.info!.height!.value()).toBe(300)
  expect(changed).toBe(1)
})

test("result is the handler's answer only for this handler and key", () => {
  const submitted = { handlerState: { id: "todos", instance: "f1", value: "done" } }
  const form = formOf(submitted)
  expect(form.result).toBeUndefined()
  expect(form.for("f1").result).toBe("done")
  expect(form.for("f2").result).toBeUndefined()
  expect(
    createForm(handler<unknown, string>("other"), { app: {}, submitted: () => submitted }).for("f1").result,
  ).toBeUndefined()
})

test("a failure for one instance gives the others no issues and no values", () => {
  const form = formOf(failure("2"))
  expect(form.for(2).fields.title!.as("text")["aria-invalid"]).toBe("true")
  expect(form.for(1).fields.title!.as("text")).toEqual({ name: "title", type: "text" })
  expect(form.fields.title!.as("text")).toEqual({ name: "title", type: "text" })
})

test("a result without the key lands on the form without one, and an empty key is refused", () => {
  const form = formOf(failure())
  expect(form.fields.title!.as("text")["aria-invalid"]).toBe("true")
  expect(() => form.for("")).toThrow(diagnostic("HAMUR_E3024", "form.for() key must not be empty"))
})

test("the fields proxy is stable, ignores symbols and promise probing, and reads nested paths", () => {
  const { fields } = formOf(failure())
  expect(fields.info).toBe(fields.info)
  expect(fields.info!.height).toBe(fields.info!.height)
  expect((fields as unknown as { then?: unknown }).then).toBeUndefined()
  expect((fields as unknown as Record<symbol, unknown>)[Symbol.iterator]).toBeUndefined()
  expect(JSON.stringify(fields)).toBe("{}")
})

test("an uncontrolled form gives defaultValue and defaultChecked where a controlled one gives value and checked", () => {
  const { fields } = createForm(handler<unknown, unknown>("todos"), {
    app: {},
    uncontrolled: true,
    submitted: () => failure(),
  })
  expect(fields.title!.as("text")).toEqual({
    name: "title",
    type: "text",
    defaultValue: "kept",
    "aria-invalid": "true",
  })
  expect(fields.plan!.as("select")).toEqual({ name: "plan", defaultValue: "pro" })
  expect(fields.agree!.as("checkbox")).toEqual({ name: "b:agree", type: "checkbox", defaultChecked: true })
  expect(fields.kind!.as("checkbox", "x")).toEqual({ name: "kind", type: "checkbox", value: "x", defaultChecked: true })
  expect(fields.title!.as("submit", "Go")).toEqual({
    name: "title",
    type: "submit",
    value: "Go",
    "aria-invalid": "true",
  })
})

test("fields are typed from the input of the handler and result from its answer", () => {
  const save = handler<
    { email: string; age?: number; info: { height: number }; tags: string[] },
    ActionFailure<{ reason: string }> | { id: string }
  >("save")
  const form = createForm(save, { app: {} })
  // @ts-expect-error `emial` is not a field of the input.
  form.fields.emial
  // @ts-expect-error `heihgt` is not a field of `info`.
  form.fields.info.heihgt
  expect(form.fields.email.as("email").name).toBe("email")
  expect(form.fields.age.as("number").name).toBe("n:age")
  expect(form.fields.info.height.as("number").name).toBe("n:info.height")
  expect(form.fields.tags[1]!.as("text").name).toBe("tags[1]")
  const result: ActionFailure<{ reason: string }> | { id: string } | undefined = form.result
  expect(result).toBeUndefined()
  const loose = createForm(handler<unknown, string>("loose"), { app: {} })
  expect(loose.fields.anything!.as("text").name).toBe("anything")
})

test("a no-JS result seeds the store of its instance", () => {
  const save = handler<{ title: string }, string>("save")
  const error = {
    status: 400,
    message: "Invalid",
    data: { issues: [{ path: ["title"], message: "Required" }], values: { title: "kept" } },
  }
  const form = createForm(save, { app: {}, submitted: () => ({ handlerState: { id: "save", instance: "7", error } }) })
  expect(form.fields.title.as("text")).toEqual({ name: "title", type: "text" })
  expect(form.for(7).fields.title.as("text")).toEqual({
    name: "title",
    type: "text",
    value: "kept",
    "aria-invalid": "true",
  })
  expect(
    form
      .for("7")
      .fields.title.issues()
      .map((issue) => issue.message),
  ).toEqual(["Required"])
  const answered = createForm(save, { app: {}, submitted: () => ({ handlerState: { id: "save", value: "done" } }) })
  expect(answered.result).toBe("done")
})

test("for(key) is the store of useAction(fn, { instance: key }): a run there moves pending, result and issues here, and only for that key", async () => {
  const app = {}
  let settle!: (value: string) => void
  let refuse!: (error: unknown) => void
  const save = Object.assign(() => new Promise<string>((resolve, reject) => ((settle = resolve), (refuse = reject))), {
    id: "save",
    url: "/_hamur/fn/save",
    method: "POST" as const,
  }) as unknown as Handler<{ title: string }, string>
  const form = createForm(save, { app })
  const seen: number[] = []
  const stop = form.subscribe(() => seen.push(form.version()))
  const row = createActionRunner(save, {
    app,
    instance: 7,
    options: () => ({ refresh: false }),
    refresh: () => Promise.resolve(),
  })

  const first = row.run({ title: "a" })
  expect([form.pending, form.for(7).pending, form.for(8).pending]).toEqual([false, true, false])
  await tick()
  refuse(
    createError({
      status: 400,
      message: "Invalid",
      data: { issues: [{ path: [{ key: "title" }], message: "Required" }] },
    }),
  )
  await first.catch(() => {})
  await tick()
  expect(form.for(7).pending).toBe(false)
  expect(form.for(7).fields.title.as("text")["aria-invalid"]).toBe("true")
  expect(form.fields.title.issues()).toEqual([])

  const second = row.run({ title: "b" })
  await tick()
  expect(form.for(7).fields.title.issues()).toEqual([])
  settle("saved")
  await second
  expect(form.for(7).result).toBe("saved")
  expect(form.result).toBeUndefined()

  row.reset()
  expect(form.for(7).result).toBeUndefined()
  expect(seen.length).toBeGreaterThan(0)
  stop()
  expect(() => form.for("")).toThrow(diagnostic("HAMUR_E3024", "form.for() key must not be empty"))
})

test("a fail() is the result and a Form post reaches the store of its instance", async () => {
  const app = {}
  const save = Object.assign(
    async (input: { title: string }) =>
      input.title === "no"
        ? fail(422, { issues: [{ path: ["title"], message: "Taken" }], values: { title: "no" } })
        : "saved",
    { id: "save", url: "/_hamur/fn/save", method: "POST" as const },
  ) as unknown as Handler<{ title: string }, string | ActionFailure>
  const form = createForm(save, { app })
  const stop = form.subscribe(() => {})
  await runFunctionForm(app, save, { title: "no" }, new FormData(), () => Promise.resolve(), undefined, {
    instance: "a",
  })
  expect(form.for("a").result).toMatchObject({ status: 422 })
  expect(form.for("a").fields.title.value()).toBe("no")
  await runFunctionForm(app, save, { title: "yes" }, new FormData(), () => Promise.resolve(), undefined, {
    instance: "a",
  })
  expect(form.for("a").result).toBe("saved")
  expect(form.for("a").fields.title.issues()).toEqual([])
  stop()
})

test("set() reports through subscribe and an uncontrolled form gives defaultValue", () => {
  const form = createForm(handler<{ title: string }, string>("save"), { app: {}, uncontrolled: true })
  let changes = 0
  const stop = form.subscribe(() => changes++)
  form.fields.title.set("typed")
  expect(changes).toBe(1)
  expect(form.version()).toBe(1)
  expect(form.fields.title.as("text")).toEqual({ name: "title", type: "text", defaultValue: "typed" })
  stop()
})

test("the type of the fields has no name the proxy leaves undefined", () => {
  type Keys = keyof FieldsOf<{ title: string; then: string; constructor: string; __version: number; $$typeof: string }>
  const left: Extract<Keys, "then" | "constructor" | "__version" | "$$typeof"> extends never ? true : false = true
  const kept: "title" extends Keys ? true : false = true
  expect([left, kept]).toEqual([true, true])
})
