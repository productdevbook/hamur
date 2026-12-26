import { afterEach, beforeEach, describe, expect, test } from "bun:test"
import type { Navigator } from "./index.ts"
import { stringify } from "../../shared/serialize.ts"
import { enhance } from "../forms.ts"
import { setNavigateTarget } from "../redirect.ts"
import { serverFunctionStub } from "../server-function-call.ts"
import { createForms } from "./forms.ts"
import { runFunctionForm } from "../action-runner.ts"
import { getFunctionPage, setFunctionPage } from "../function-page.ts"
import {
  type FakeForm,
  type FakeSubmitter,
  actionSetup,
  addTodo,
  answer,
  assigned,
  bindNavigator,
  button,
  dataOr,
  documentListeners,
  failure,
  fakeForm,
  fnRedirect,
  fnValue,
  hold,
  install,
  makeNavigator,
  page,
  readPage,
  root,
  routesAnswer,
  settle,
  stubFetch,
  submitForm,
  uninstall,
  until,
  windowListeners,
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

const REDIRECT = () =>
  new Response(stringify({ redirect: "/done" }), {
    headers: { "content-type": "application/json", "x-hamur-fn": "redirect" },
  })

/** `form` inside an element with `outer`. */
function inside(form: FakeForm, outer: Record<string, string>): FakeForm {
  return Object.assign(form, {
    closest: (selector: string) => {
      const name = selector.slice(1, -1)
      return name in form.attributes
        ? form
        : name in outer
          ? { getAttribute: (key: string) => outer[key] ?? null }
          : null
    },
  })
}

const ON = {
  "data-hamur-replace": "",
  "data-hamur-scroll": "false",
  "data-hamur-keepfocus": "",
  "data-hamur-view-transition": "slide",
}
const OFF = {
  "data-hamur-replace": "false",
  "data-hamur-scroll": "true",
  "data-hamur-keepfocus": "false",
  "data-hamur-view-transition": "false",
}
const ASKED = { replace: true, scroll: false, keepFocus: true, viewTransition: { types: ["slide"] } }
const PLAIN = { replace: false, viewTransition: false }

test('a GET form\'s navigation takes each option from the submit button, the form or an element around it, and "false" turns one off', () => {
  const asked: unknown[] = []
  const { onSubmit } = createForms({
    root: root as never,
    roots: undefined,
    baseURL: "/",
    paths: undefined,
    matchPage: undefined,
    hashed: false,
    pageURL: () => new URL("http://localhost/todos"),
    startNavigation: async (_to, options) => void asked.push(options),
  })
  const submit = (form: FakeForm, submitter: FakeSubmitter | null = null) => {
    let prevented = false
    onSubmit({
      target: form,
      submitter,
      defaultPrevented: false,
      preventDefault: () => void (prevented = true),
    } as never)
    return prevented
  }
  submit(fakeForm({ action: "/search" }))
  submit(fakeForm({ action: "/search", ...ON }))
  submit(inside(fakeForm({ action: "/search" }), ON))
  submit(inside(fakeForm({ action: "/search", ...OFF }), ON))
  submit(fakeForm({ action: "/search", ...OFF }), button(ON))
  submit(fakeForm({ action: "/search", ...ON }), button(OFF))
  expect(asked).toEqual([{ replace: false }, ASKED, ASKED, PLAIN, ASKED, PLAIN])
  expect(submit(inside(fakeForm({ action: "/search" }), { "data-hamur-reload": "" }))).toBe(false)
  expect(
    submit(inside(fakeForm({ action: "/search", "data-hamur-reload": "false" }), { "data-hamur-reload": "" })),
  ).toBe(true)
  expect(
    submit(fakeForm({ action: "/search", "data-hamur-reload": "" }), button({ "data-hamur-reload": "false" })),
  ).toBe(true)
})

test("the redirect of a form's post navigates with the form's options; with data-hamur-reload the post is the browser's", async () => {
  const { onTodos, app, navigator } = actionSetup(() => routesAnswer({}))
  await onTodos()
  const calls = stubFetch(REDIRECT)
  const asked: unknown[] = []
  const functionPage = getFunctionPage()
  setNavigateTarget({ navigator, href: (to) => String(to), origin: "http://localhost" })
  setFunctionPage({ ...functionPage, openRedirect: async (to, options) => void asked.push([to, options]) })
  const send = async (attributes: Record<string, string>, submitter: FakeSubmitter | null = null) => {
    const listeners: Array<(event: unknown) => void> = []
    const form = Object.assign(fakeForm({ method: "post", ...attributes }, [["title", "t"]]), {
      addEventListener: (_type: string, fn: (event: unknown) => void) => void listeners.push(fn),
      removeEventListener() {},
    })
    const stop = enhance(form as never, {
      call: (input, formData) => runFunctionForm(app, addTodo, input as never, formData, async () => {}),
    })
    let prevented = false
    for (const fn of listeners)
      fn({ target: form, submitter, defaultPrevented: false, preventDefault: () => void (prevented = true) })
    await settle()
    stop()
    return prevented
  }
  try {
    expect(await send({})).toBe(true)
    expect(await send(ON)).toBe(true)
    expect(await send(ON, button(OFF))).toBe(true)
    expect(await send({ "data-hamur-reload": "" })).toBe(false)
  } finally {
    setNavigateTarget(undefined)
    setFunctionPage(functionPage)
  }
  const how = { keepFocus: true, scroll: false, viewTransition: { types: ["slide"] } }
  expect(asked).toEqual([
    ["/done", { external: false, replace: false }],
    ["/done", { external: false, replace: true, ...how }],
    ["/done", { external: false, replace: false, viewTransition: false }],
  ])
  expect(calls).toHaveLength(3)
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
  expect(fire({ hasAttribute: () => false, getAttribute: () => null })).toBe(true)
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

describe("the redirect of a server function", () => {
  afterEach(() => setNavigateTarget(undefined))

  const stub = (method: "GET" | "POST", batch = false) =>
    serverFunctionStub<string, string>("feedfacefeedface", {
      method,
      url: "/_hamur/fn/feedfacefeedface",
      ...(batch ? { batch } : {}),
    })

  /** `/shop` is a kept parent page with a read around `/shop/new` and `/shop/posts`; `/c` has its own. */
  async function shopSetup(answers: Record<string, () => unknown> = {}) {
    const runs: Record<string, number> = {}
    const updates: string[] = []
    const reading = (name: string, path: string) =>
      readPage(name, path, () => {
        runs[name] = (runs[name] ?? 0) + 1
        return answers[name]?.() ?? { n: runs[name] }
      })
    const made = (navigator = makeNavigator({
      root,
      routes: [
        page("index", "/"),
        {
          ...reading("shop", "/shop"),
          children: [page("shop-new", "/shop/new"), reading("shop-posts", "/shop/posts")],
        },
        reading("c", "/c"),
      ],
      baseURL: "/",
      payload: { route: "index", data: {}, state: {}, config: {}, serverRendered: true },
      data: { staleTime: 60_000 },
      adapter: { update: (ctx) => void updates.push(ctx.route.path) },
    }))
    setNavigateTarget({ navigator: made, href: (to) => String(to), origin: "http://localhost" })
    await made.navigate("/shop/new")
    const types: string[] = []
    made.onAfterNavigate((navigation) => void types.push(navigation.type))
    return { navigator: made, runs, updates, types }
  }

  /** Answers the stub's request once `release` is called. */
  function heldAnswer(respond: () => Response) {
    let release: () => void = () => {}
    const held = new Promise<void>((resolve) => (release = resolve))
    stubFetch(() => held.then(respond))
    return () => release()
  }

  test("opens its target with a fresh read of every route, the kept parent and a prefetched page included, and asks no blocker", async () => {
    stubFetch(() => fnRedirect("/shop/posts"))
    const { navigator, runs, types } = await shopSetup()
    await navigator.prefetch("/shop/posts")
    expect(runs).toEqual({ shop: 1, "shop-posts": 1 })
    const asked: string[] = []
    navigator.block(({ type }) => (asked.push(type), true))
    const moved = await stub("POST")("x").catch((error) => error)
    expect(moved.to).toBe("/shop/posts")
    await until(() => types.length > 0)
    expect(location.href).toBe("http://localhost/shop/posts")
    expect(runs).toEqual({ shop: 2, "shop-posts": 2 })
    expect(asked).toEqual([])
    expect(types).toEqual(["form"])
  })

  test("drops the data other pages left in the client cache", async () => {
    stubFetch(() => fnRedirect("/shop/posts"))
    const { navigator, runs, types } = await shopSetup()
    await navigator.navigate("/c")
    await navigator.navigate("/shop/new")
    expect(runs.c).toBe(1)
    types.length = 0
    await stub("POST")("x").catch(() => {})
    await until(() => types.length > 0)
    await navigator.navigate("/c")
    expect(runs.c).toBe(2)
  })

  test("with document loads the target without asking a blocker", async () => {
    stubFetch(() => fnRedirect("/shop/posts", { document: true }))
    const { navigator } = await shopSetup()
    navigator.block(() => true)
    await stub("POST")("x").catch(() => {})
    await until(() => assigned.length > 0)
    expect(assigned).toEqual(["http://localhost/shop/posts"])
    for (const fn of windowListeners.get("beforeunload") ?? []) fn(new Event("beforeunload") as never)
    expect(navigator.unloadLetGo()).toBe(true)
  })

  test("is not followed when the user went elsewhere while the call ran; that page refreshes once", async () => {
    const release = heldAnswer(() => fnRedirect("/shop/posts"))
    const { navigator, runs, updates } = await shopSetup()
    const call = stub("POST")("x").catch((error) => error)
    await navigator.navigate("/c")
    expect(runs.c).toBe(1)
    release()
    expect((await call).to).toBe("/shop/posts")
    await until(() => runs.c === 2)
    await settle()
    expect(location.href).toBe("http://localhost/c")
    expect(runs).toEqual({ shop: 1, c: 2 })
    expect(updates.at(-1)).toBe("/c")
  })

  test("that came while the other navigation still reads makes it read again, as the call may have changed that, then refreshes the page it opened", async () => {
    const release = heldAnswer(() => fnRedirect("/shop/posts"))
    const loads: Array<() => void> = []
    const { navigator, runs } = await shopSetup({
      c: () => new Promise((resolve) => loads.push(() => resolve({ n: loads.length }))),
    })
    const call = stub("POST")("x").catch((error) => error)
    const going = navigator.navigate("/c")
    await until(() => loads.length === 1)
    release()
    await call
    await settle()
    expect(runs.c).toBe(1)
    loads[0]!()
    await until(() => loads.length === 2)
    loads[1]!()
    await going
    await until(() => loads.length === 3)
    loads[2]!()
    await settle()
    expect(location.href).toBe("http://localhost/c")
    expect(runs).toEqual({ shop: 1, c: 3 })
  })

  test("leaves a navigation that waits for a blocker's answer alone", async () => {
    const release = heldAnswer(() => fnRedirect("/shop/posts"))
    const { navigator, runs } = await shopSetup()
    let answer: (block: boolean) => void = () => {}
    navigator.block(() => new Promise<boolean>((resolve) => (answer = resolve)))
    const call = stub("POST")("x").catch((error) => error)
    const going = navigator.navigate("/c")
    await settle()
    release()
    await call
    await settle()
    answer(false)
    await going
    await until(() => runs.c === 2)
    expect(location.href).toBe("http://localhost/c")
  })

  test("of a batch is the first one's, by the same rule", async () => {
    const batch = () =>
      new Response(stringify({ results: [{ value: 1 }, { redirect: "/shop/posts" }, { redirect: "/c" }] }), {
        headers: { "content-type": "application/json", "x-hamur-fn": "batch" },
      })
    stubFetch(batch)
    const { navigator, runs, types } = await shopSetup()
    navigator.block(() => true)
    const call = stub("POST", true)
    const results = await Promise.allSettled([call("a"), call("b"), call("c")])
    expect(results.map((result) => result.status)).toEqual(["fulfilled", "rejected", "rejected"])
    await until(() => types.length > 0)
    expect(location.href).toBe("http://localhost/shop/posts")
    expect(runs).toEqual({ shop: 2, "shop-posts": 1 })
  })

  test("of a GET call is a plain navigation: a blocker is asked, and one started since drops it with no refresh", async () => {
    stubFetch(() => fnRedirect("/shop/posts"))
    const { navigator, runs } = await shopSetup()
    const asked: string[] = []
    const remove = navigator.block(({ type }) => (asked.push(type), true))
    await stub("GET")("x").catch(() => {})
    await settle()
    expect(asked).toEqual(["goto"])
    expect(location.href).toBe("http://localhost/shop/new")
    remove()
    const call = stub("GET")("x").catch((error) => error)
    await navigator.navigate("/c")
    expect((await call).to).toBe("/shop/posts")
    await settle()
    expect(location.href).toBe("http://localhost/c")
    expect(runs).toEqual({ shop: 1, c: 1 })
  })
})

test("a dialog submit, by method or formmethod, is not the form submission that unloads the page", () => {
  const { navigator } = actionSetup(() => routesAnswer({}))
  const unload = () => {
    for (const fn of windowListeners.get("beforeunload") ?? []) fn(new Event("beforeunload") as never)
    return navigator.unloadLetGo()
  }
  submitForm(fakeForm({ method: "dialog" }))
  expect(unload()).toBe(false)
  submitForm(fakeForm({ method: "post" }), button({ formmethod: "dialog" }))
  expect(unload()).toBe(false)
  submitForm(fakeForm({ method: "dialog", "data-hamur-reload": "" }))
  expect(unload()).toBe(false)
  submitForm(fakeForm({ method: "post" }))
  expect(unload()).toBe(true)
})

test("a GET form on a page whose path starts with // navigates on its own origin", async () => {
  history.replaceState(null, "", "http://localhost//evil.test/x")
  actionSetup(() => routesAnswer({}), { routes: [page("all", "/**:slug")] })
  expect(submitForm(fakeForm({}, [["q", "a"]])).defaultPrevented).toBe(true)
  await settle()
  expect(location.href).toBe("http://localhost//evil.test/x?q=a")
})
