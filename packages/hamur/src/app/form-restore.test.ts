import { expect, test } from "bun:test"
import { focusFirstInvalid, focusInvalidWhenShown, restoreLiveForm, watchFocus } from "./form-restore.ts"

const input = (name: string, extra: Record<string, unknown> = {}) => ({
  tagName: "INPUT",
  name,
  type: "text",
  value: "",
  defaultValue: "",
  checked: false,
  defaultChecked: false,
  getAttribute: () => null,
  ...extra,
})
const formOf = (controls: unknown[]) => ({ querySelectorAll: () => controls as never[] })

test("an empty text input and textarea get the posted value as their default; one with a value, a password, a file and a hidden field do not", () => {
  const email = input("email")
  const typed = input("typed", { value: "mine" })
  const area = input("bio", { tagName: "TEXTAREA", type: undefined })
  const secret = input("pw", { type: "password" })
  const file = input("f", { type: "file" })
  const hidden = input("h", { type: "hidden" })
  restoreLiveForm(formOf([email, typed, area, secret, file, hidden]), {
    email: "a@b.c",
    typed: "x",
    bio: "hi",
    pw: "s",
    f: "f",
    h: "h",
  })
  expect([
    email.defaultValue,
    typed.defaultValue,
    area.defaultValue,
    secret.defaultValue,
    file.defaultValue,
    hidden.defaultValue,
  ]).toEqual(["a@b.c", "", "hi", "", "", ""])
})

test("nested names, prefixes, numbers and values that are not text are read as the server reads them", () => {
  const height = input("n:info.height")
  const second = input("tags[1]")
  const list = input("list")
  restoreLiveForm(formOf([height, second, list]), { info: { height: 180 }, tags: ["a", "b"], list: ["x"] })
  expect([height.defaultValue, second.defaultValue, list.defaultValue]).toEqual(["180", "b", ""])
})

test("a checkbox or radio is checked by default when its value matches; an already checked one and a boolean checkbox are handled", () => {
  const radio = input("plan", { type: "radio", value: "pro" })
  const other = input("plan", { type: "radio", value: "free" })
  const boolean = input("b:agree", { type: "checkbox", value: "on" })
  const off = input("b:off", { type: "checkbox", value: "on" })
  const valued = input("kind", { type: "checkbox", value: "x", getAttribute: () => "x" })
  const taken = input("kind", { type: "checkbox", value: "y", checked: true, getAttribute: () => "y" })
  restoreLiveForm(formOf([radio, other, boolean, off, valued, taken]), {
    plan: "pro",
    agree: true,
    off: false,
    kind: ["x", "y"],
  })
  expect([radio, other, boolean, off, valued].map((control) => control.defaultChecked)).toEqual([
    true,
    false,
    true,
    false,
    true,
  ])
  expect(taken.defaultChecked).toBe(false)
})

test("a select with no selection gets defaultSelected on the matching option; a multiple select on each; one with a selection is left", () => {
  const options = (...values: string[]) => values.map((value) => ({ value, selected: false, defaultSelected: false }))
  const size = { tagName: "SELECT", name: "size", options: options("s", "m") }
  const tags = { tagName: "SELECT", name: "tags", multiple: true, options: options("a", "b", "c") }
  const chosen = {
    tagName: "SELECT",
    name: "kept",
    options: [
      { value: "1", selected: false, defaultSelected: false },
      { value: "2", selected: true, defaultSelected: false },
    ],
  }
  restoreLiveForm(formOf([size, tags, chosen]), { size: "m", tags: ["a", "c"], kept: "1" })
  expect(size.options.map((option) => option.defaultSelected)).toEqual([false, true])
  expect(tags.options.map((option) => option.defaultSelected)).toEqual([true, false, true])
  expect(chosen.options.map((option) => option.defaultSelected)).toEqual([false, false])
})

test("values that are not an object restore nothing", () => {
  const email = input("email")
  for (const values of [undefined, null, "text", 3]) restoreLiveForm(formOf([email]), values)
  expect(email.defaultValue).toBe("")
})

test("focus goes to the first aria-invalid element of the form, else of the document, else nowhere", () => {
  const calls: string[] = []
  const target = (name: string) => ({ tagName: "INPUT", focus: () => void calls.push(name) })
  focusFirstInvalid(
    { querySelector: () => target("form") as never },
    { querySelector: () => target("document") as never },
  )
  focusFirstInvalid({ querySelector: () => null }, { querySelector: () => target("document") as never })
  focusFirstInvalid({ querySelector: () => null }, undefined)
  expect(calls).toEqual(["form", "document"])
})

interface Shown {
  form: Parameters<typeof focusInvalidWhenShown>[0]
  focused: string[]
  invalid(...names: string[]): void
  mutate(): void
  moveFocus(): void
  listeners(): number
}

/** A form whose invalid fields the test changes, a document with the unrelated field `elsewhere`, and a MutationObserver it fires by hand. */
function shown(): Shown & { restore(): void } {
  const globals = globalThis as { MutationObserver?: unknown }
  const original = globals.MutationObserver
  let callback: () => void = () => {}
  globals.MutationObserver = class {
    constructor(next: () => void) {
      callback = next
    }
    observe() {}
    disconnect() {}
  }
  const focused: string[] = []
  let names: string[] = []
  const control = (name: string) => ({ focus: () => void focused.push(name) })
  const focusin = new Set<() => void>()
  const document = {
    querySelector: () => control("elsewhere"),
    addEventListener: (_type: string, listener: () => void) => void focusin.add(listener),
    removeEventListener: (_type: string, listener: () => void) => void focusin.delete(listener),
  }
  return {
    form: { querySelector: () => (names[0] ? control(names[0]) : null), ownerDocument: document } as never,
    focused,
    invalid: (...next) => void (names = next),
    mutate: () => callback(),
    moveFocus: () => focusin.forEach((listener) => listener()),
    listeners: () => focusin.size,
    restore: () => void (globals.MutationObserver = original),
  }
}

const later = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

test("focusInvalidWhenShown waits for the form to change, so a field that was invalid before is not focused when only another is now", async () => {
  const page = shown()
  try {
    page.invalid("a")
    focusInvalidWhenShown(page.form, watchFocus(page.form), 100)
    await later(10)
    expect(page.focused).toEqual([])
    page.invalid("b")
    page.mutate()
    await later(10)
    expect(page.focused).toEqual(["b"])
    await later(120)
    expect(page.focused).toEqual(["b"])
  } finally {
    page.restore()
  }
})

test("focusInvalidWhenShown focuses after the wait when the form never changed, and looks in its own form only", async () => {
  const page = shown()
  try {
    page.invalid("a")
    focusInvalidWhenShown(page.form, watchFocus(page.form), 20)
    await later(40)
    expect(page.focused).toEqual(["a"])
    page.invalid()
    focusInvalidWhenShown(page.form, watchFocus(page.form), 20)
    await later(40)
    expect(page.focused).toEqual(["a"])
  } finally {
    page.restore()
  }
})

test("focusInvalidWhenShown focuses nothing when focus moved after the submit, before or while it waits, and removes its listener", async () => {
  const page = shown()
  try {
    page.invalid("a")
    const early = watchFocus(page.form)
    page.moveFocus()
    focusInvalidWhenShown(page.form, early, 20)
    await later(40)
    expect([page.focused, page.listeners()]).toEqual([[], 0])

    const waiting = watchFocus(page.form)
    focusInvalidWhenShown(page.form, waiting, 30)
    page.moveFocus()
    page.mutate()
    await later(50)
    expect([page.focused, page.listeners()]).toEqual([[], 0])
  } finally {
    page.restore()
  }
})

test("focusInvalidWhenShown stops after the first focus: a later change of the form does not take focus back", async () => {
  const page = shown()
  try {
    page.invalid("a")
    focusInvalidWhenShown(page.form, watchFocus(page.form), 100)
    page.mutate()
    await later(10)
    expect([page.focused, page.listeners()]).toEqual([["a"], 0])
    page.invalid("b")
    page.mutate()
    await later(20)
    expect(page.focused).toEqual(["a"])
  } finally {
    page.restore()
  }
})
