import { expect, test } from "bun:test"
import type { AppContext } from "hamur/app"
import { createIcons } from "./icons.ts"
import type { IconDefaults, IconifyJSON, IconRuntimeOptions } from "../types.ts"

const TEST: IconifyJSON = {
  prefix: "test",
  width: 24,
  height: 24,
  icons: { dot: { body: '<circle cx="12" cy="12" r="6" fill="currentColor"/>' } },
}
const OPTIONS: IconRuntimeOptions = {
  prefixes: ["test"],
  serverBundle: ["test"],
  provider: "server",
  iconifyApiEndpoint: "https://api.iconify.design",
  fetchTimeout: 1500,
  cssSelectorPrefix: "i-",
  cssWherePseudo: true,
}
const app = () => ({ modulePayload: {} }) as unknown as AppContext
const make = (warnings: string[] = []) =>
  createIcons(OPTIONS, (message) => warnings.push(message), new Map([["test", TEST]]))

test("an alias names the icon it stands for", () => {
  const view = make().view(app(), { name: "logo" }, { aliases: { logo: "test:dot" } })
  expect(view.mode === "svg" && view.attrs["data-hamur-icon"]).toBe("test:dot")
  expect(view.mode === "svg" && view.nodes).toHaveLength(1)
})

test("an alias is its own key only: a name that is not one is read as given", () => {
  const view = make().view(app(), { name: "test:dot" }, { aliases: { "test:dot": "test:nope" } })
  expect(view.mode === "svg" && view.attrs["data-hamur-icon"]).toBe("test:nope")
  const inherited = make().view(app(), { name: "toString" }, { aliases: {} })
  expect(inherited.mode === "svg" && inherited.nodes).toEqual([])
})

test("size, class and mode of runtimeConfig.public.icon apply when no prop is given, and a prop wins", () => {
  const config: IconDefaults = { size: 32, class: "icon", mode: "css" }
  const css = make().view(app(), { name: "test:dot" }, config)
  expect(css.mode).toBe("css")
  expect(css.attrs.class).toBe("i-test:dot icon")
  expect(css.attrs.style).toBe("width:32px;height:32px")
  const svg = make().view(app(), { name: "test:dot", mode: "svg", size: "2rem", class: "mine" }, config)
  expect(svg.mode).toBe("svg")
  expect([svg.attrs.width, svg.attrs.class]).toEqual(["2rem", "mine"])
  const defaults = make().view(app(), { name: "test:dot" }, {})
  expect([defaults.mode, defaults.attrs.width]).toEqual(["svg", "1em"])
})

test("a customize prop changes the body and the result is sanitised", () => {
  const calls: string[] = []
  const view = make().view(app(), {
    name: "test:dot",
    customize: (body, name, prefix) => {
      calls.push(`${prefix}:${name}`)
      return body.replace("<circle", '<circle stroke-width="2" onload="x()"')
    },
  })
  if (view.mode !== "svg") throw new Error("expected svg")
  const circle = view.nodes[0] as { attrs: Record<string, unknown> }
  expect(circle.attrs["stroke-width"]).toBe("2")
  expect(circle.attrs.onload).toBeUndefined()
  expect(calls).toEqual(["test:dot"])
})

test("a name that is not prefix:name, i-form or alias renders empty and logs once", () => {
  const warnings: string[] = []
  const icons = make(warnings)
  const view = icons.view(app(), { name: "MyLogo" }, { aliases: { logo: "test:dot" } })
  icons.view(app(), { name: "MyLogo" })
  expect(view.mode === "svg" && view.nodes).toEqual([])
  expect(warnings).toEqual([
    '[icon] Icon name "MyLogo" is not "prefix:name" or "i-prefix-name"; import a component, or put the SVG in a custom collection',
  ])
})
