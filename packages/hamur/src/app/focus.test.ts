import { afterEach, beforeEach, expect, test } from "bun:test"
import { focusAfterNavigation } from "./focus.ts"

class Fake {
  attrs = new Map<string, string>()
  children: Fake[] = []
  lists = 0
  constructor(
    readonly localName: string,
    readonly hidden = false,
  ) {}
  getAttribute(name: string) {
    return this.attrs.get(name) ?? null
  }
  setAttribute(name: string, value: string) {
    this.attrs.set(name, value)
  }
  removeAttribute(name: string) {
    this.attrs.delete(name)
  }
  addEventListener() {}
  removeEventListener() {}
  matches(selector: string) {
    return selector === this.localName || (selector === "[autofocus]" && this.attrs.has("autofocus"))
  }
  descendants(): Fake[] {
    return this.children.flatMap((child) => [child, ...child.descendants()])
  }
  querySelector(selector: string) {
    return this.descendants().find((element) => element.matches(selector)) ?? null
  }
  querySelectorAll(selector: string) {
    this.lists++
    return this.descendants().filter((element) => element.matches(selector))
  }
  focus() {
    if (!this.hidden) active = this
  }
}

let active: Fake | null = null
const saved = Object.getOwnPropertyDescriptor(globalThis, "document")

beforeEach(() => {
  active = null
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    writable: true,
    value: {
      get activeElement() {
        return active
      },
      getElementById: () => null,
      getElementsByName: () => [],
    },
  })
})

afterEach(() => {
  if (saved) Object.defineProperty(globalThis, "document", saved)
  else delete (globalThis as Record<string, unknown>).document
})

const focus = (entering: Fake[], root = new Fake("main")) =>
  focusAfterNavigation({
    mode: "heading",
    hash: "",
    entering: entering as unknown as Element[],
    root: root as unknown as Element,
  })

test("a hidden h1 first and a visible one second: the visible one takes the focus", () => {
  const page = new Fake("section")
  const hidden = new Fake("h1", true)
  const shown = new Fake("h1")
  page.children.push(hidden, shown)
  focus([page])
  expect(active).toBe(shown)
  expect(hidden.getAttribute("tabindex")).toBeNull()
  expect(shown.getAttribute("tabindex")).toBe("-1")
})

test("with one h1 the full list of matches is never read", () => {
  const page = new Fake("section")
  const heading = new Fake("h1")
  page.children.push(new Fake("p"), heading)
  focus([page])
  expect(active).toBe(heading)
  expect(page.lists).toBe(0)
})

test("[autofocus] comes before the h1, and an entering element that is itself the h1 is taken first", () => {
  const page = new Fake("section")
  const input = new Fake("input")
  input.setAttribute("autofocus", "")
  page.children.push(new Fake("h1"), input)
  focus([page])
  expect(active).toBe(input)

  const heading = new Fake("h1")
  heading.children.push(new Fake("h1"))
  focus([heading])
  expect(active).toBe(heading)
})

test("no h1 in the entering elements: the root's h1, then the root", () => {
  const root = new Fake("main")
  const heading = new Fake("h1")
  root.children.push(heading)
  focus([new Fake("section")], root)
  expect(active).toBe(heading)

  const bare = new Fake("main")
  focus([new Fake("section")], bare)
  expect(active).toBe(bare)
})
