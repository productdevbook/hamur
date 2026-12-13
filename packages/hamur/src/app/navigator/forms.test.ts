import { afterEach, beforeEach, expect, test } from "bun:test"
import type { Navigator } from "./index.ts"
import { enhance } from "../forms.ts"
import {
  type FakeForm,
  type FakeSubmitter,
  actionSetup,
  addTodo,
  answer,
  bindNavigator,
  button,
  dataOr,
  documentListeners,
  failure,
  fakeForm,
  fnValue,
  hold,
  install,
  makeNavigator,
  page,
  root,
  routesAnswer,
  settle,
  stubFetch,
  submitForm,
  uninstall,
  until,
} from "./test-helpers.ts"

let navigator: Navigator | undefined
beforeEach(install)
beforeEach(() =>
  bindNavigator((made) => {
    navigator = made
  }),
)
afterEach(() => {
  uninstall(navigator)
  navigator = undefined
})

test("a GET form submit navigates (type form) to the form's fields and prevents the default", async () => {
  const { navigator, updates } = actionSetup(() => routesAnswer({}))
  const seen: unknown[] = []
  const state = () => seen.push([navigator.get().to, navigator.get().type])
  expect(submitForm(fakeForm({ action: "/search" }, [["q", "x"]])).defaultPrevented).toBe(true)
  state()
  submitForm(
    fakeForm({ action: "/search#top", "data-hamur-replace": "" }, [
      ["q", "a b"],
      ["f", new File(["1"], "a.txt")],
    ]),
  )
  state()
  submitForm(fakeForm({ action: "/search?old=1", method: "GET" }), button({}, "q", "y"))
  state()
  expect(seen).toEqual([
    ["/search?q=x", "form"],
    ["/search?q=a+b&f=a.txt#top", "form"],
    ["/search?q=y", "form"],
  ])
  await until(() => updates.length > 0)
  expect(updates.map((update) => update.path)).toEqual(["/search?q=y"])
})

test("data-hamur-reload, a target, dialog, text/plain, a GET multipart form, another origin and a page without an action stay native", async () => {
  const { sent, onTodos } = actionSetup(dataOr(failure))
  await onTodos()
  const cases: Array<[FakeForm, FakeSubmitter | null]> = [
    [fakeForm({ method: "post", "data-hamur-reload": "" }), null],
    [fakeForm({ method: "post" }), button({ "data-hamur-reload": "" })],
    [fakeForm({ method: "post", target: "_blank" }), null],
    [fakeForm({ method: "post" }), button({ formtarget: "frame" })],
    [fakeForm({ method: "dialog" }), null],
    [fakeForm({ method: "post", enctype: "text/plain" }), null],
    [fakeForm({ method: "get", enctype: "multipart/form-data" }), null],
    [fakeForm({ method: "post", action: "https://other.test/todos" }), null],
    [fakeForm({ method: "post", action: "/plain" }), null],
  ]
  for (const [form, submitter] of cases) expect(submitForm(form, submitter).defaultPrevented).toBe(false)
  await settle()
  expect(sent).toEqual([])
})

test("enhance: onSubmit sees the form data and the submitter, and cancel() stops the handler call", async () => {
  const { onTodos } = actionSetup(dataOr(failure))
  await onTodos()
  const seen: unknown[] = []
  const calls: Array<[Record<string, unknown>, string]> = []
  let cancelNext = true
  const listeners: Array<(event: unknown) => void> = []
  const form = Object.assign(fakeForm({ method: "post" }, [["title", "t"]]), {
    addEventListener: (_type: string, fn: (event: unknown) => void) => void listeners.push(fn),
    removeEventListener: () => void listeners.splice(0),
  })
  const submit = (submitter: FakeSubmitter | null = null) => {
    const event = {
      target: form,
      submitter,
      defaultPrevented: false,
      preventDefault() {
        this.defaultPrevented = true
      },
    }
    for (const fn of listeners) fn(event)
    return event
  }
  const stop = enhance(form as never, {
    onSubmit: ({ formData, submitter, cancel }) => {
      seen.push([formData.get("title"), (submitter as FakeSubmitter | null)?.name])
      formData.append("extra", "1")
      if (cancelNext) cancel()
    },
    call: async (input, formData) => (calls.push([input, new URLSearchParams(formData as never).toString()]), true),
  })
  expect(form.attributes["data-hamur-form"]).toBe("")
  expect(submit(button({}, "go", "1")).defaultPrevented).toBe(true)
  await settle()
  expect(calls).toEqual([])
  cancelNext = false
  submit(button({}, "go", "1"))
  await settle()
  expect(seen).toEqual([
    ["t", "go"],
    ["t", "go"],
  ])
  expect(calls).toEqual([[{ title: "t", go: "1", extra: "1" }, "title=t&go=1&extra=1"]])
  stop()
  expect(form.attributes["data-hamur-form"]).toBeUndefined()
  submit()
  await settle()
  expect(calls).toHaveLength(1)
})

test("a route middleware that awaits a call does not deadlock the navigation", async () => {
  const updates: string[] = []
  navigator = makeNavigator({
    root,
    routes: [
      page("index", "/", true),
      {
        ...page("fast", "/fast", true),
        component: async () => ({
          default: "fast",
          meta: { middleware: [async () => void (await addTodo("x"))] },
        }),
      },
    ],
    baseURL: "/",
    payload: { route: "index", data: {}, state: {}, config: {}, serverRendered: true },
    adapter: { update: (ctx) => void updates.push(ctx.route.path) },
    fetch: async () => routesAnswer({ index: {}, fast: {} }),
  })
  stubFetch(() => fnValue("ok"))
  const outcome = await Promise.race([
    navigator.navigate("/fast").then(() => "done"),
    Bun.sleep(1000).then(() => "stuck"),
  ])
  await settle()
  expect(outcome).toBe("done")
  expect(updates.length > 0 && updates.every((path) => path === "/fast")).toBe(true)
  expect(navigator.get()).toEqual({ state: "idle", pending: false })
})

test("enhance with call: a submit posts nothing to the navigator, hands formToObject of the fields to call after onSubmit, honours cancel(), resets a data-hamur-reset form after a success and stops with the cleanup", async () => {
  const { sent, onTodos } = actionSetup(dataOr(() => answer({ type: "success", status: 200 })))
  await onTodos()
  const listeners: Array<(event: unknown) => void> = []
  const form = Object.assign(
    fakeForm({ method: "post", "data-hamur-reset": "" }, [
      ["title", "x"],
      ["n:qty", "2"],
    ]),
    {
      addEventListener: (_type: string, fn: (event: unknown) => void) => void listeners.push(fn),
      removeEventListener: (_type: string, fn: (event: unknown) => void) =>
        void listeners.splice(listeners.indexOf(fn), 1),
    },
  )
  const calls: unknown[] = []
  const seen: string[] = []
  let ok = true
  let cancel = false
  const stop = enhance(form as never, {
    onSubmit: (args) => {
      seen.push(String(args.formData.get("title")))
      if (cancel) args.cancel()
    },
    call: async (input) => (calls.push(input), ok),
  })
  const submit = () => {
    const event = {
      target: form,
      submitter: null,
      defaultPrevented: false,
      preventDefault() {
        this.defaultPrevented = true
      },
    }
    for (const fn of [...listeners]) fn(event)
    for (const fn of documentListeners.get("submit") ?? []) fn(event as never)
    return event
  }
  expect(submit().defaultPrevented).toBe(true)
  await settle()
  expect([calls, seen, form.resets, sent.length]).toEqual([[{ title: "x", qty: 2 }], ["x"], 1, 0])
  ok = false
  submit()
  await settle()
  expect([calls.length, form.resets]).toEqual([2, 1])
  cancel = true
  submit()
  await settle()
  expect(calls).toHaveLength(2)
  stop()
  expect(listeners).toHaveLength(0)
})

test("enhance with call leaves a submit whose submitter has formaction or formmethod to the navigator and the browser, and hands call the FormData too", async () => {
  const listeners: Array<(event: unknown) => void> = []
  const form = Object.assign(fakeForm({ method: "post" }, [["title", "x"]]), {
    addEventListener: (_type: string, fn: (event: unknown) => void) => void listeners.push(fn),
    removeEventListener() {},
  })
  const calls: unknown[][] = []
  enhance(form as never, { call: async (...args) => (calls.push(args), true) })
  const fire = (submitter: unknown) => {
    const event = {
      target: form,
      submitter,
      defaultPrevented: false,
      preventDefault() {
        this.defaultPrevented = true
      },
    }
    for (const fn of listeners) fn(event)
    return event.defaultPrevented
  }
  expect(fire({ hasAttribute: (name: string) => name === "formaction" })).toBe(false)
  expect(fire({ hasAttribute: (name: string) => name === "formmethod" })).toBe(false)
  expect(calls).toHaveLength(0)
  expect(fire({ hasAttribute: () => false })).toBe(true)
  await settle()
  expect(calls).toHaveLength(1)
  expect(calls[0]![1]).toBeInstanceOf(FormData)
})

test("enhance with call sets data-pending from submit until call ends, on a success, a false, a rejection and a throw, and keeps it while a second submit runs", async () => {
  const listeners: Array<(event: unknown) => void> = []
  const form = Object.assign(fakeForm({ method: "post" }, [["title", "x"]]), {
    addEventListener: (_type: string, fn: (event: unknown) => void) => void listeners.push(fn),
    removeEventListener() {},
  })
  const runs: Array<Record<"end" | "fail" | "no", () => void>> = []
  let mode: "settle" | "throw" = "settle"
  enhance(form as never, {
    call: () => {
      if (mode === "throw") throw new Error("sync")
      return new Promise<boolean>((resolve, reject) =>
        runs.push({ end: () => resolve(true), fail: () => reject(new Error("no")), no: () => resolve(false) }),
      )
    },
  })
  const submit = () => {
    const event = {
      target: form,
      submitter: null,
      defaultPrevented: false,
      preventDefault() {
        this.defaultPrevented = true
      },
    }
    for (const fn of listeners) fn(event)
  }
  const pending = () => "data-pending" in form.attributes
  expect(pending()).toBe(false)
  const end = async (how: "end" | "fail" | "no") => {
    runs.shift()![how]()
    await settle()
  }
  for (const how of ["end", "no", "fail"] as const) {
    submit()
    expect([how, pending()]).toEqual([how, true])
    await end(how)
    expect([how, pending()]).toEqual([how, false])
  }
  submit()
  submit()
  await end("end")
  expect(pending()).toBe(true)
  await end("end")
  expect(pending()).toBe(false)
  mode = "throw"
  submit()
  await settle()
  expect(pending()).toBe(false)
})

test("enhance with call focuses the first invalid field of its own form only after a failure with issues, not after a success, another failure or a redirect", async () => {
  const listeners: Array<(event: unknown) => void> = []
  const focused: string[] = []
  const elsewhere = { focus: () => void focused.push("elsewhere") }
  const form = Object.assign(fakeForm({ method: "post" }, [["title", "x"]]), {
    addEventListener: (_type: string, fn: (event: unknown) => void) => void listeners.push(fn),
    removeEventListener() {},
    querySelector: () => ({ focus: () => void focused.push("own") }),
    ownerDocument: { querySelector: () => elsewhere, addEventListener() {}, removeEventListener() {} },
  })
  let outcome: boolean | "invalid" = true
  enhance(form as never, { call: async () => outcome })
  const submit = async () => {
    const event = {
      target: form,
      submitter: null,
      defaultPrevented: false,
      preventDefault() {
        this.defaultPrevented = true
      },
    }
    for (const fn of listeners) fn(event)
    await settle()
  }
  await submit()
  outcome = false
  await submit()
  await Bun.sleep(300)
  expect(focused).toEqual([])
  outcome = "invalid"
  await submit()
  await until(() => focused.length > 0)
  expect(focused).toEqual(["own"])
})

test("data-pending is left off a form the navigator does not mark as Hamur's", async () => {
  const { onTodos } = actionSetup(dataOr((request) => hold(request.signal)))
  await onTodos()
  const form = fakeForm({ method: "post" }, [["title", "x"]])
  submitForm(form)
  await settle()
  expect("data-pending" in form.attributes).toBe(false)
})
