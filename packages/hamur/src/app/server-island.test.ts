import { expect, test } from "bun:test"
import { createAppContext, type AppContext } from "./app.ts"
import { createHead } from "./head.ts"
import { parseServerComponentProps } from "./server-component.ts"
import {
  startServerIslands,
  beginServerIslands,
  renderedServerIslands,
  renderServerIsland,
  serverIslandHoles,
  serverIslandProps,
} from "./server-island.ts"
import { createState } from "./state.ts"
import { diagnostic } from "../shared/diagnostic-link.ts"

const appContext = (): AppContext =>
  createAppContext({ state: createState(), config: { public: {} }, head: createHead() })

function islandRender(names = ["Cart", "User"]) {
  const app = appContext()
  const sealed: Array<{ name: string; text: string }> = []
  const rendered: string[] = []
  beginServerIslands(app, {
    names: new Set(names),
    seal: async (name, text) => {
      sealed.push({ name, text })
      return `sealed-${sealed.length}`
    },
    onRender: (name) => void rendered.push(name),
  })
  return { app, sealed, rendered }
}

test("a server island with props carries its name, a uid in render order and the sealed props text", async () => {
  const { app, sealed } = islandRender()
  const cart = renderServerIsland(app, "a", "Cart", { item: "tea", at: new Date(5) })
  expect(cart.uid).toBe("s0")
  expect(await cart.attributes).toEqual({ name: "Cart", uid: "s0", p: "sealed-1" })
  expect(sealed).toHaveLength(1)
  expect(sealed[0]!.name).toBe("Cart")
  expect(parseServerComponentProps(sealed[0]!.text)).toEqual({ item: "tea", at: new Date(5) })
  expect(await renderServerIsland(app, "b", "User").attributes).toEqual({ name: "User", uid: "s1" })
  expect(sealed).toHaveLength(1)
})

test("a render pass that meets the same island again gets the same uid and seal; the names are listed once", async () => {
  const { app, sealed, rendered } = islandRender()
  const first = renderServerIsland(app, "a", "Cart", { item: "tea" })
  const again = renderServerIsland(app, "a", "Cart", { item: "tea" })
  expect(again).toBe(first)
  renderServerIsland(app, "b", "Cart", { item: "milk" })
  await first.attributes
  expect(sealed).toHaveLength(2)
  expect(renderedServerIslands(app)).toEqual(["Cart"])
  expect(rendered).toEqual(["Cart", "Cart"])
})

test("an island the build does not have, or a render without server islands, fails SSR", () => {
  expect(() => renderServerIsland(islandRender(["Cart"]).app, "a", "Nope")).toThrow(
    diagnostic("HAMUR_E3069", "Unknown server island Nope"),
  )
  expect(() => renderServerIsland(appContext(), "a", "Cart")).toThrow(
    diagnostic("HAMUR_E3069", "Unknown server island Cart"),
  )
  expect(renderedServerIslands(appContext())).toEqual([])
})

test("a prop the endpoint could not read fails SSR naming it", () => {
  const { app } = islandRender()
  expect(() => renderServerIsland(app, "a", "Cart", { item: "tea", onClick: () => {} })).toThrow(
    'Prop "onClick" of server island Cart cannot be serialized',
  )
  const shared = { a: 1 }
  expect(() => serverIslandProps("Cart", { one: shared, two: shared })).toThrow(
    'Prop "two" of server island Cart cannot be serialized',
  )
  expect(() => serverIslandProps("Cart", { pattern: /x/ })).toThrow(
    'Prop "pattern" of server island Cart cannot be serialized',
  )
})

test("a seal that fails rejects the attributes, so the render fails where it awaits them", async () => {
  const app = appContext()
  beginServerIslands(app, { names: new Set(["Cart"]), seal: () => Promise.reject(new Error("HAMUR_KEY is not set")) })
  await expect(renderServerIsland(app, "a", "Cart", { item: "tea" }).attributes).rejects.toThrow("HAMUR_KEY is not set")
})

test("the holes of a shell are the islands the render wrote, each uid once with the props of its last render", async () => {
  const { app } = islandRender()
  renderServerIsland(app, "a", "Cart", { item: "tea" })
  renderServerIsland(app, "a", "Cart", { item: "coffee" })
  renderServerIsland(app, "b", "User")
  expect(await serverIslandHoles(app)).toEqual([
    { kind: "server-island", uid: "s0", name: "Cart", p: "sealed-2" },
    { kind: "server-island", uid: "s1", name: "User" },
  ])
  expect(await serverIslandHoles(appContext())).toEqual([])
})

test("an island refreshes once when its props changed while detached", async () => {
  class ElementStub {
    isConnected = true
    innerHTML = ""
    props = "one"
    getAttribute(key: string) {
      return key === "name" ? "Cart" : key === "props" ? this.props : null
    }
  }
  let Island!: new () => ElementStub & {
    connectedCallback(): void
    disconnectedCallback(): void
    attributeChangedCallback(name: string, before: string, now: string): void
  }
  const requests: string[] = []
  const globals = {
    HTMLElement: ElementStub,
    document: { readyState: "complete" },
    customElements: { get: () => undefined, define: (_: string, ctor: typeof Island) => (Island = ctor) },
    fetch: async (url: string) => {
      requests.push(url)
      return Response.json({ html: String(requests.length) })
    },
  }
  const saved = new Map(Object.keys(globals).map((key) => [key, Object.getOwnPropertyDescriptor(globalThis, key)]))
  try {
    for (const [key, value] of Object.entries(globals))
      Object.defineProperty(globalThis, key, { value, configurable: true })
    startServerIslands(appContext())
    const element = new Island()
    element.connectedCallback()
    await Bun.sleep(0)
    expect(element.innerHTML).toBe("1")
    element.isConnected = false
    element.disconnectedCallback()
    element.props = "two"
    element.attributeChangedCallback("props", "one", "two")
    expect(requests).toHaveLength(1)
    element.isConnected = true
    element.connectedCallback()
    await Bun.sleep(0)
    expect(requests).toHaveLength(2)
    expect(requests[1]).toEndWith("?props=two")
    expect(element.innerHTML).toBe("2")
  } finally {
    for (const key of Object.keys(globals)) {
      const descriptor = saved.get(key)
      if (descriptor) Object.defineProperty(globalThis, key, descriptor)
      else Reflect.deleteProperty(globalThis, key)
    }
  }
})
