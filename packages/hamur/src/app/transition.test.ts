import { afterEach, beforeEach, describe, expect, jest, test } from "bun:test"
import { FakeEl } from "../../../../tests/utils/fake-element.ts"
import {
  isTransitionMeta,
  resolveTransition,
  runTransition,
  startSwap,
  whenChildren,
  type PageTransition,
} from "./transition.ts"
import { SWAP_BASE, targetsFromRecords } from "./swap-targets.ts"

const asElement = (el: FakeEl) => el as unknown as Element
const frames: Array<() => void> = []
const saved = new Map<string, PropertyDescriptor | undefined>()
let styles = new Map<unknown, Record<string, string>>()

function stub(name: string, value: unknown): void {
  saved.set(name, Object.getOwnPropertyDescriptor(globalThis, name))
  Object.defineProperty(globalThis, name, { value, configurable: true, writable: true })
}

const nextFrame = () => frames.splice(0).forEach((fn) => fn())

beforeEach(() => {
  frames.length = 0
  styles = new Map()
  // First: fake timers replace a requestAnimationFrame that is there.
  jest.useFakeTimers()
  stub("requestAnimationFrame", (fn: () => void) => void frames.push(fn))
  stub("getComputedStyle", (el: unknown) => styles.get(el) ?? {})
})

afterEach(() => {
  for (const [name, descriptor] of saved) {
    if (descriptor) Object.defineProperty(globalThis, name, descriptor)
    else delete (globalThis as Record<string, unknown>)[name]
  }
  saved.clear()
  jest.useRealTimers()
})

describe("runTransition", () => {
  test("adds -from and -active, swaps -from for -to on the next frame, removes all three on the element's own transitionend", async () => {
    const el = new FakeEl()
    styles.set(el, { transitionDuration: "0.3s", transitionDelay: "0s" })
    const done = runTransition(asElement(el), "page", "enter")
    expect(el.log).toEqual(["+page-enter-from", "+page-enter-active"])
    nextFrame()
    expect(el.log.slice(2)).toEqual(["-page-enter-from", "+page-enter-to"])
    el.fire("transitionend", new FakeEl())
    expect([...el.classes]).toEqual(["page-enter-active", "page-enter-to"])
    el.fire("transitionend")
    await done
    expect(el.classes.size).toBe(0)
  })

  test("an explicit duration ends it after that many ms, whatever the computed time", async () => {
    const el = new FakeEl()
    styles.set(el, { transitionDuration: "5s" })
    let ended = false
    const done = runTransition(asElement(el), "x", "leave", 120).then(() => void (ended = true))
    nextFrame()
    jest.advanceTimersByTime(119)
    await Promise.resolve()
    expect(ended).toBe(false)
    jest.advanceTimersByTime(1)
    await done
    expect(el.classes.size).toBe(0)
  })

  test("without a duration it waits the largest computed transition duration plus delay", async () => {
    const el = new FakeEl()
    styles.set(el, { transitionDuration: "100ms, 0.2s", transitionDelay: "50ms, 0.1s" })
    let ended = false
    const done = runTransition(asElement(el), "x", "enter").then(() => void (ended = true))
    nextFrame()
    jest.advanceTimersByTime(299)
    await Promise.resolve()
    expect(ended).toBe(false)
    jest.advanceTimersByTime(1)
    await done
    expect(ended).toBe(true)
  })

  test("the animation duration times its iteration count plus delay counts too", async () => {
    const el = new FakeEl()
    styles.set(el, { animationDuration: "100ms", animationDelay: "20ms", animationIterationCount: "3" })
    let ended = false
    const done = runTransition(asElement(el), "x", "enter").then(() => void (ended = true))
    nextFrame()
    jest.advanceTimersByTime(319)
    await Promise.resolve()
    expect(ended).toBe(false)
    jest.advanceTimersByTime(1)
    await done
  })

  test("no computed time ends it on the next frame", async () => {
    const el = new FakeEl()
    const done = runTransition(asElement(el), "x", "enter")
    nextFrame()
    await done
    expect(el.log).toEqual([
      "+x-enter-from",
      "+x-enter-active",
      "-x-enter-from",
      "+x-enter-to",
      "-x-enter-from",
      "-x-enter-active",
      "-x-enter-to",
    ])
  })

  test("an abort ends it early and removes its classes", async () => {
    const el = new FakeEl()
    const controller = new AbortController()
    const done = runTransition(asElement(el), "x", "leave", 5000, controller.signal)
    nextFrame()
    expect(el.classes.has("x-leave-to")).toBe(true)
    controller.abort()
    await done
    expect(el.classes.size).toBe(0)
  })

  test("an aborted signal adds no class", async () => {
    const el = new FakeEl()
    const controller = new AbortController()
    controller.abort()
    await runTransition(asElement(el), "x", "enter", 10, controller.signal)
    expect(el.log).toEqual([])
  })
})

describe("resolveTransition", () => {
  const app = {
    pageTransition: { name: "fade", mode: "out-in" as const, duration: 200 },
    layoutTransition: false as const,
  }

  test("the app's value when the page sets none, or true", () => {
    expect(resolveTransition(app, {}, "page")).toEqual(app.pageTransition)
    expect(resolveTransition(app, { pageTransition: true }, "page")).toEqual(app.pageTransition)
  })

  test("false turns it off", () => {
    expect(resolveTransition(app, { pageTransition: false }, "page")).toBeUndefined()
  })

  test("a meta object merges over the app's key by key", () => {
    expect(resolveTransition(app, { pageTransition: { name: "slide" } }, "page")).toEqual({
      name: "slide",
      mode: "out-in",
      duration: 200,
    })
    expect(resolveTransition(app, { pageTransition: { mode: "in-out" } }, "page")).toEqual({
      name: "fade",
      mode: "in-out",
      duration: 200,
    })
  })

  test("with no app value a meta object needs a name, and true is nothing", () => {
    expect(resolveTransition(app, { layoutTransition: { name: "l" } }, "layout")).toEqual({ name: "l" })
    expect(resolveTransition(app, { layoutTransition: { appear: true } }, "layout")).toBeUndefined()
    expect(resolveTransition(app, { layoutTransition: true }, "layout")).toBeUndefined()
  })

  test("a value of the wrong type resolves to none", () => {
    expect(resolveTransition(app, { pageTransition: "slide" }, "page")).toBeUndefined()
    expect(isTransitionMeta("slide")).toBe(false)
    expect(isTransitionMeta({ name: "x", mode: "both" })).toBe(false)
    expect(isTransitionMeta({ duration: { enter: 1, leave: 2 } })).toBe(true)
  })
})

describe("startSwap", () => {
  function scene() {
    const root = new FakeEl("root")
    const old = new FakeEl()
    root.appendChild(old)
    const leaving = [{ element: asElement(old), parent: root as unknown as Node, next: null }]
    old.remove()
    const fresh = new FakeEl()
    root.appendChild(fresh)
    return { root, old, fresh, leaving, entering: [asElement(fresh)] }
  }
  const transition = (mode: PageTransition["mode"]): PageTransition => ({ name: "p", mode, duration: 50 })

  test("out-in: the ghost leaves while the new element is hidden, then the new element enters on enter()", async () => {
    const { root, fresh, leaving, entering } = scene()
    const swap = startSwap(transition("out-in"), { leaving, entering }, SWAP_BASE)
    const ghost = root.children[0]!
    expect(ghost.attrs.has("data-hamur-ghost")).toBe(true)
    expect(ghost.attrs.get("aria-hidden")).toBe("true")
    expect(ghost.attrs.has("inert")).toBe(true)
    expect(ghost.classes.has("p-leave-active")).toBe(true)
    expect(fresh.attrs.has("hidden")).toBe(true)
    expect(fresh.classes.size).toBe(0)
    nextFrame()
    jest.advanceTimersByTime(50)
    await swap.left
    expect(root.children).toEqual([fresh])
    swap.enter()
    expect(fresh.attrs.has("hidden")).toBe(false)
    expect(fresh.classes.has("p-enter-active")).toBe(true)
    nextFrame()
    jest.advanceTimersByTime(50)
    await swap.entered
    expect(fresh.classes.size).toBe(0)
  })

  test("default: enter and leave together", async () => {
    const { fresh, leaving, entering, root } = scene()
    const swap = startSwap(transition(undefined), { leaving, entering }, SWAP_BASE)
    expect(root.children[0]!.classes.has("p-leave-active")).toBe(true)
    expect(fresh.classes.has("p-enter-active")).toBe(true)
    expect(fresh.attrs.has("hidden")).toBe(false)
    nextFrame()
    jest.advanceTimersByTime(50)
    await swap.left
    await swap.entered
    expect(root.children).toEqual([fresh])
  })

  test("in-out: the enter first, the leave after it", async () => {
    const { fresh, leaving, entering, root } = scene()
    const swap = startSwap(transition("in-out"), { leaving, entering }, SWAP_BASE)
    const ghost = root.children[0]!
    expect(fresh.classes.has("p-enter-active")).toBe(true)
    expect(ghost.classes.size).toBe(0)
    nextFrame()
    jest.advanceTimersByTime(50)
    await swap.entered
    await Promise.resolve()
    expect(ghost.classes.has("p-leave-active")).toBe(true)
    nextFrame()
    jest.advanceTimersByTime(50)
    await swap.left
    expect(root.children).toEqual([fresh])
  })

  test("an abort removes the classes, the ghosts and hidden", async () => {
    const { fresh, leaving, entering, root } = scene()
    const swap = startSwap(transition("out-in"), { leaving, entering }, SWAP_BASE)
    nextFrame()
    swap.abort()
    await swap.left
    expect(root.children).toEqual([fresh])
    expect(fresh.attrs.has("hidden")).toBe(false)
    expect(swap.aborted).toBe(true)
    await swap.entered
  })
})

describe("targetsFromRecords", () => {
  test("a removed element leaves and an added connected one enters, outermost only, ghosts ignored", () => {
    const root = new FakeEl("root")
    const gone = new FakeEl()
    const inner = new FakeEl()
    gone.appendChild(inner)
    const added = new FakeEl()
    const nested = new FakeEl()
    added.appendChild(nested)
    root.appendChild(added)
    const ghost = new FakeEl()
    ghost.setAttribute("data-hamur-ghost", "")
    root.appendChild(ghost)
    const records = [
      { type: "childList", target: root, removedNodes: [gone], addedNodes: [], nextSibling: null },
      { type: "childList", target: root, removedNodes: [], addedNodes: [added, nested, ghost], nextSibling: null },
    ] as unknown as MutationRecord[]
    const { leaving, entering } = targetsFromRecords(records)
    expect(leaving.map((item) => item.element)).toEqual([gone as unknown as Element])
    expect(entering).toEqual([added as unknown as Element])
  })

  test("a hidden attribute that took an element out of rendering makes it leave, with the old value for its ghost", () => {
    const root = new FakeEl("root")
    const kept = new FakeEl()
    root.appendChild(kept)
    kept.setAttribute("hidden", "")
    ;(kept as unknown as { checkVisibility: () => boolean }).checkVisibility = () => false
    const { leaving } = targetsFromRecords([
      { type: "attributes", target: kept, attributeName: "hidden", oldValue: null },
    ] as unknown as MutationRecord[])
    expect(leaving).toHaveLength(1)
    expect(leaving[0]!.old).toEqual({ name: "hidden", value: null })
  })
})

describe("startSwap hidden and ghosts", () => {
  const transition = (mode: PageTransition["mode"]): PageTransition => ({ name: "p", mode, duration: 50 })

  function leavingTree(build: (old: FakeEl) => void) {
    const root = new FakeEl("root")
    const old = new FakeEl()
    build(old)
    root.appendChild(old)
    const leaving = [{ element: asElement(old), parent: root as unknown as Node, next: null }]
    old.remove()
    const fresh = new FakeEl()
    root.appendChild(fresh)
    return { root, old, fresh, leaving, entering: [asElement(fresh)] }
  }

  test("a hidden the app set on an entering element stays through the leave, the enter and an abort", async () => {
    const { fresh, leaving, entering } = leavingTree(() => {})
    fresh.setAttribute("hidden", "")
    const swap = startSwap(transition("out-in"), { leaving, entering }, SWAP_BASE)
    nextFrame()
    jest.advanceTimersByTime(50)
    await swap.left
    swap.enter()
    expect(fresh.attrs.has("hidden")).toBe(true)
    swap.abort()
    await swap.entered
    expect(fresh.attrs.has("hidden")).toBe(true)
  })

  test("an abort in default mode touches no hidden", async () => {
    const { fresh, leaving, entering } = leavingTree(() => {})
    fresh.setAttribute("hidden", "")
    const swap = startSwap(transition(undefined), { leaving, entering }, SWAP_BASE)
    swap.abort()
    await swap.entered
    expect(fresh.attrs.has("hidden")).toBe(true)
  })

  test("the ghost keeps what the clone showed and acts on nothing", () => {
    const { root, leaving, entering } = leavingTree((old) => {
      const radio = new FakeEl("input")
      radio.setAttribute("name", "plan")
      radio.setAttribute("form", "f")
      radio.setAttribute("checked", "")
      const frame = new FakeEl("iframe")
      frame.setAttribute("src", "/x")
      frame.setAttribute("srcdoc", "<p>")
      const video = new FakeEl("video")
      video.setAttribute("autoplay", "")
      video.setAttribute("src", "/v.mp4")
      video.appendChild(new FakeEl("source"))
      const area = new FakeEl("textarea")
      area.setAttribute("autofocus", "")
      old.appendChild(radio)
      old.appendChild(frame)
      old.appendChild(video)
      old.appendChild(area)
      old.appendChild(new FakeEl("script"))
      old.appendChild(new FakeEl("link"))
      old.appendChild(new FakeEl("embed"))
    })
    startSwap(transition("out-in"), { leaving, entering }, SWAP_BASE)
    const ghost = root.children[0]!
    const [radio, frame, video, area] = ghost.children
    expect(ghost.children.map((child) => child.tag)).toEqual(["input", "iframe", "video", "textarea"])
    expect(radio!.attrs.has("name")).toBe(false)
    expect(radio!.attrs.has("form")).toBe(false)
    expect(radio!.attrs.has("checked")).toBe(true)
    expect(frame!.attrs.has("src")).toBe(false)
    expect(frame!.attrs.has("srcdoc")).toBe(false)
    expect(video!.attrs.has("autoplay")).toBe(false)
    expect(video!.attrs.has("src")).toBe(false)
    expect(video!.attrs.get("preload")).toBe("none")
    expect(video!.children).toHaveLength(0)
    expect(area!.attrs.has("autofocus")).toBe(false)
  })

  const define = (names: string[]) =>
    Object.assign(globalThis, {
      customElements: { get: (name: string) => (names.includes(name) ? class {} : undefined) },
    })

  test("a tree holding a registered custom element gets no ghost and just leaves", async () => {
    define(["my-widget"])
    try {
      const { root, fresh, leaving, entering } = leavingTree((old) => old.appendChild(new FakeEl("my-widget")))
      const swap = startSwap(transition("out-in"), { leaving, entering }, SWAP_BASE)
      expect(root.children.length).toBe(1)
      expect(root.children[0]).toBe(fresh)
      await swap.left
      swap.enter()
      expect(fresh.attrs.has("hidden")).toBe(false)
    } finally {
      Reflect.deleteProperty(globalThis, "customElements")
    }
  })

  test("a hyphenated tag nothing registered, such as ng-component, gets a ghost", () => {
    define(["my-widget"])
    try {
      const { root, leaving, entering } = leavingTree((old) => old.appendChild(new FakeEl("ng-component")))
      startSwap(transition(undefined), { leaving, entering }, SWAP_BASE)
      expect(root.children.length).toBe(2)
    } finally {
      Reflect.deleteProperty(globalThis, "customElements")
    }
  })

  test("a customized built-in (is=) counts as a custom element", () => {
    const { root, leaving, entering } = leavingTree((old) => old.setAttribute("is", "x-button"))
    startSwap(transition(undefined), { leaving, entering }, SWAP_BASE)
    expect(root.children.length).toBe(1)
  })
})

describe("targetsFromRecords moved nodes", () => {
  test("a connected node that was removed and added by the same update is neither entering nor leaving", () => {
    const root = new FakeEl("root")
    const moved = new FakeEl()
    const fresh = new FakeEl()
    root.appendChild(fresh)
    root.appendChild(moved)
    const { leaving, entering } = targetsFromRecords([
      { type: "childList", target: root, removedNodes: [moved], addedNodes: [], nextSibling: null },
      { type: "childList", target: root, removedNodes: [], addedNodes: [moved, fresh], nextSibling: null },
    ] as unknown as MutationRecord[])
    expect(leaving).toHaveLength(0)
    expect(entering).toEqual([fresh as unknown as Element])
  })
})

describe("whenChildren", () => {
  let callback: (() => void) | undefined
  beforeEach(() => {
    callback = undefined
    stub(
      "MutationObserver",
      class {
        constructor(fn: () => void) {
          callback = fn
        }
        observe() {}
        disconnect() {}
      },
    )
  })

  test("resolves with the children as soon as a mutation leaves some", async () => {
    const root = new FakeEl("root")
    const done = whenChildren(asElement(root))
    const child = new FakeEl()
    root.appendChild(child)
    callback!()
    expect(await done).toEqual([child as unknown as Element])
  })

  test("resolves empty after the bound when nothing is ever added", async () => {
    const done = whenChildren(asElement(new FakeEl("root")), 500)
    jest.advanceTimersByTime(500)
    expect(await done).toEqual([])
  })

  test("resolves at once when the root already has children", async () => {
    const root = new FakeEl("root")
    root.appendChild(new FakeEl())
    expect(await whenChildren(asElement(root))).toHaveLength(1)
  })
})
