import { expect, test } from "bun:test"
import { createAppContext, type AppContext } from "./app.ts"
import { createHead } from "./head.ts"
import {
  beginIslandPage,
  connectIslands,
  islandAttributes,
  islandReference,
  islandReferenceKey,
  isIslandReference,
  markIsland,
  referenceOnly,
  renderedIslands,
  renderIsland,
} from "./island.ts"
import { createState } from "./state.ts"
import { AsyncLocalStorage } from "node:async_hooks"
import { islandScope, setIslandScope } from "./island-link.ts"
import { resolveLinkTarget } from "./link.ts"
import { parse } from "../shared/serialize.ts"
import { diagnostic } from "../shared/diagnostic-link.ts"

const appContext = (): AppContext =>
  createAppContext({ state: createState(), config: { public: {} }, head: createHead() })

function islandPage(
  checks: {
    taint?: (value: object | string, path: () => string) => void
    checkText?: (text: string) => void
    directives?: string[]
  } = {},
) {
  const app = appContext()
  const calls: Array<{ props: Record<string, unknown>; idPrefix: string }> = []
  beginIslandPage(app, {
    file: "app/pages/blog/[slug].tsx",
    library: "react",
    render: async (_component, props, ctx) => {
      calls.push({ props, idPrefix: ctx.idPrefix })
      return { html: `<b>${String(props.start)}</b>`, head: '<link rel="stylesheet" href="/x.css">' }
    },
    context: { app, url: new URL("http://localhost/blog/a"), route: {} as never, baseURL: "/" },
    ...checks,
  })
  return { app, calls }
}

function Counter() {
  return null
}
markIsland(Counter, "islands/Counter")

test("a page with islands holds one server style that gives hamur-island and hamur-slot no box of their own", () => {
  const { app } = islandPage()
  expect(app.head.render().head.join("")).not.toContain("display:contents")
  renderIsland(app, ":r0:", Counter, { start: 1 })
  renderIsland(app, ":r1:", Counter, { start: 2 }, "visible")
  const styles = app.head.render().head.filter((tag) => tag.includes("display:contents"))
  expect(styles).toHaveLength(1)
  expect(styles[0]).toEndWith(">hamur-island,hamur-slot{display:contents}</style>")
})

test("an island renders as its own root with the props the browser parses, under a uid in render order", async () => {
  const { app, calls } = islandPage()
  const first = renderIsland(app, ":r0:", Counter, { start: 2, when: new Date(0) }, "visible")
  const second = renderIsland(app, ":r1:", Counter, { start: 3 })
  expect(first.attributes).toEqual({
    uid: "i0",
    component: "#hamur-chunk/islands/Counter",
    library: "react",
    on: "visible",
    props: first.attributes.props!,
    ssr: "",
  })
  expect(parse(first.attributes.props!)).toEqual({ start: 2, when: new Date(0) })
  expect(second.uid).toBe("i1")
  expect(await first.html).toBe("<b>2</b>")
  expect(renderIsland(app, ":r0:", Counter, { start: 2, when: new Date(0) }, "visible")).toBe(first)
  expect(calls.map((call) => call.idPrefix)).toEqual(["i0", "i1"])
  expect(calls[0]!.props.when).toBeInstanceOf(Date)
  await second.html
  expect(renderedIslands(app)).toEqual({
    keys: ["islands/Counter", "island-libraries/react", "island-directives/visible"],
    lazy: [],
    head: ['<link rel="stylesheet" href="/x.css">'],
    only: [],
    linked: expect.any(Boolean),
  })
  expect(renderedIslands(appContext())).toBeUndefined()
})

test("an island on a full page, a component outside app/islands/ and a function prop each throw", () => {
  expect(() => renderIsland(appContext(), ":r0:", Counter)).toThrow(
    diagnostic(
      "HAMUR_E3034",
      `Island Counter on a fully hydrated page: use defineLazyHydrationComponent for a component that hydrates later, or set meta.hydrate: "islands"`,
    ),
  )
  const { app } = islandPage()
  expect(() => renderIsland(app, ":r0:", function Plain() {})).toThrow(
    diagnostic("HAMUR_E3035", "Island component of app/pages/blog/[slug].tsx is not in app/islands/; move it there"),
  )
  expect(() => renderIsland(app, ":r0:", Counter, { start: 1, onClick: () => {} })).toThrow(
    diagnostic("HAMUR_E3030", `Island prop "onClick" of Counter cannot be serialized`),
  )
})

test("an island outside app/islands/ on a fully hydrated page is named in the error", () => {
  const app = appContext()
  beginIslandPage(app, {
    file: "",
    library: "html",
    render: async () => ({ html: "" }),
    context: { app, url: new URL("http://localhost/"), route: {} as never, baseURL: "/" },
    full: true,
  })
  expect(() => renderIsland(app, ":r0:", function Panel() {})).toThrow(
    diagnostic("HAMUR_E3035", "Island Panel is not in app/islands/; move it there"),
  )
})

test("island props pass the request's taint check and the dev secret check before they reach the HTML", () => {
  const secret = { token: "s3cret" }
  const texts: string[] = []
  const { app } = islandPage({
    taint: (value, path) => {
      if (value === secret)
        throw Object.assign(new Error(`server-only: ${path()} must not reach the client`), { status: 500 })
    },
    checkText: (text) => void texts.push(text),
  })
  expect(() => renderIsland(app, ":r0:", Counter, { user: secret })).toThrow(
    "server-only: props.user must not reach the client",
  )
  renderIsland(app, ":r1:", Counter, { start: 1 })
  expect(texts.map((text) => parse(text))).toEqual([{ start: 1 }])
})

function Other() {
  return null
}
markIsland(Other, "islands/Other")

test("an island under a directive is lazy and names its directive module; load and only islands are not", async () => {
  const { app, calls } = islandPage()
  renderIsland(app, ":r0:", Counter, { start: 1 }, { media: "(max-width: 600px)" })
  renderIsland(app, ":r1:", Other, {}, "idle")
  renderIsland(app, ":r2:", Other, {}, "load")
  renderIsland(app, ":r3:", Counter, {}, { time: 50 })
  expect(renderedIslands(app)).toMatchObject({
    keys: [
      "islands/Counter",
      "island-libraries/react",
      "island-directives/media",
      "islands/Other",
      "island-directives/idle",
      "island-directives/time",
    ],
    lazy: ["islands/Counter"],
  })
  expect(calls).toHaveLength(4)
  const only = islandPage()
  const island = renderIsland(only.app, ":r0:", Counter, { start: 4 }, "only")
  expect(island.attributes).toEqual({
    uid: "i0",
    component: "#hamur-chunk/islands/Counter",
    library: "react",
    on: "only",
    props: island.attributes.props!,
  })
  expect(island.html).toBeUndefined()
  expect(only.calls).toEqual([])
  expect(renderedIslands(only.app)).toMatchObject({ keys: ["islands/Counter", "island-libraries/react"], lazy: [] })
})

test("each directive writes its on attribute, and never, an unknown name and a bad value throw", () => {
  const { app } = islandPage()
  let n = 0
  const on = (value: unknown) => renderIsland(app, `:r${n++}:`, Counter, {}, value as "load").attributes.on
  expect(["load", "idle", "visible", "interaction", "only"].map(on)).toEqual([
    "load",
    "idle",
    "visible",
    "interaction",
    "only",
  ])
  expect(on({ media: "(max-width: 600px)" })).toBe("media:(max-width: 600px)")
  expect(on({ time: 0 })).toBe("time:0")
  expect(() => on("never")).toThrow(
    diagnostic(
      "HAMUR_E3031",
      'Island Counter has on="never"; use load, idle, visible, interaction, only, { media } or { time }',
    ),
  )
  expect(() => on("hover")).toThrow(
    diagnostic(
      "HAMUR_E3031",
      'Island Counter has on="hover"; use load, idle, visible, interaction, only, { media } or { time }',
    ),
  )
  expect(() => on({ hover: { delay: 1 } })).toThrow(
    diagnostic(
      "HAMUR_E3031",
      'Island Counter has on="hover"; use load, idle, visible, interaction, only, { media } or { time }',
    ),
  )
  expect(() => on({ time: -1 })).toThrow(
    diagnostic("HAMUR_E3028", "Island Counter: time must be a number of milliseconds (got -1)"),
  )
  expect(() => on({ time: "5" })).toThrow(
    diagnostic("HAMUR_E3028", 'Island Counter: time must be a number of milliseconds (got "5")'),
  )
  expect(() => on({ media: 3 })).toThrow(
    diagnostic("HAMUR_E3032", "Island Counter: media must be a media query string (got 3)"),
  )
  expect(() => on({ media: "a", time: 1 })).toThrow(
    diagnostic(
      "HAMUR_E3031",
      'Island Counter has on={"media":"a","time":1}; use load, idle, visible, interaction, only, { media } or { time }',
    ),
  )
  expect(() => on({ visible: true })).toThrow(
    diagnostic(
      "HAMUR_E3031",
      'Island Counter has on={"visible":true}; use load, idle, visible, interaction, only, { media } or { time }',
    ),
  )
  expect(() => on(5)).toThrow(
    diagnostic(
      "HAMUR_E3031",
      "Island Counter has on=5; use load, idle, visible, interaction, only, { media } or { time }",
    ),
  )
})

test("an island's children render first as a root of their own under s<uid>, and the island gets their HTML as slots.default", async () => {
  const app = appContext()
  const calls: Array<{ component: unknown; idPrefix: string; slots?: { default?: string } }> = []
  function Children() {
    return null
  }
  beginIslandPage(app, {
    file: "app/pages/post.tsx",
    library: "react",
    render: async (component, _props, ctx) => {
      calls.push({ component, idPrefix: ctx.idPrefix, ...(ctx.slots ? { slots: ctx.slots } : {}) })
      return component === Children
        ? { html: "<p>children</p>", head: '<link rel="stylesheet" href="/children.css">' }
        : { html: `<b>${ctx.slots?.default ?? ""}</b>` }
    },
    context: { app, url: new URL("http://localhost/post"), route: {} as never, baseURL: "/" },
  })
  const island = renderIsland(app, ":r0:", Counter, {}, "load", { component: Children })
  expect(island.attributes["slot-uid"]).toBe("si0")
  expect(await island.html).toBe("<b><p>children</p></b>")
  expect(calls).toEqual([
    { component: Children, idPrefix: "si0" },
    { component: Counter, idPrefix: "i0", slots: { default: "<p>children</p>" } },
  ])
  expect(renderedIslands(app)?.head).toEqual(['<link rel="stylesheet" href="/children.css">'])
  const plain = renderIsland(app, ":r1:", Counter, {})
  expect(plain.attributes).not.toHaveProperty("slot-uid")
  await plain.html
  expect(calls[2]).toEqual({ component: Counter, idPrefix: "i1" })
})

test("children on an only island throw, as it has no server HTML to hold them", () => {
  const { app } = islandPage()
  expect(() => renderIsland(app, ":r0:", Counter, {}, "only", { component: Counter })).toThrow(
    diagnostic(
      "HAMUR_E3036",
      `Island Counter has children and on="only"; children need the island's server HTML, so give it another directive`,
    ),
  )
})

test("a module's directive is taken as a name or as the one key of an object, its options in the serializer's text, and its module is the island's directive chunk", () => {
  const { app } = islandPage({ directives: ["hover"] })
  const plain = renderIsland(app, ":r0:", Counter, {}, "hover" as "load")
  const given = renderIsland(app, ":r1:", Other, {}, { hover: { delay: 200, since: new Date(0) } } as unknown as "load")
  const bare = renderIsland(app, ":r2:", Other, {}, { hover: undefined } as unknown as "load")
  expect(plain.attributes.on).toBe("hover")
  expect(plain.attributes.ssr).toBe("")
  expect(given.attributes.on!.startsWith("hover:")).toBe(true)
  expect(parse(given.attributes.on!.slice("hover:".length))).toEqual({ delay: 200, since: new Date(0) })
  expect(bare.attributes.on).toBe("hover")
  expect(renderedIslands(app)).toMatchObject({
    keys: ["islands/Counter", "island-libraries/react", "island-directives/hover", "islands/Other"],
    lazy: ["islands/Counter", "island-libraries/react", "islands/Other"],
  })
  expect(() => renderIsland(app, ":r3:", Counter, {}, "swipe" as "load")).toThrow(
    diagnostic(
      "HAMUR_E3031",
      'Island Counter has on="swipe"; use load, idle, visible, interaction, only, hover, { media } or { time }',
    ),
  )
  expect(() => renderIsland(app, ":r4:", Counter, {}, { hover: () => {} } as unknown as "load")).toThrow(
    diagnostic("HAMUR_E3030", "Island on.hover options of Counter cannot be serialized"),
  )
})

test("persist and persistProps are written on the element, also for an only island", () => {
  const { app } = islandPage()
  const kept = renderIsland(app, ":r0:", Counter, { start: 1 }, "visible", undefined, {
    persist: "player",
    persistProps: true,
  })
  expect(kept.attributes).toEqual({
    uid: "i0",
    component: "#hamur-chunk/islands/Counter",
    library: "react",
    on: "visible",
    props: kept.attributes.props!,
    ssr: "",
    persist: "player",
    "persist-props": "",
  })
  const only = renderIsland(app, ":r1:", Other, {}, "only", undefined, { persist: "menu" })
  expect(only.attributes).toEqual({
    uid: "i1",
    component: "#hamur-chunk/islands/Other",
    library: "react",
    on: "only",
    props: only.attributes.props!,
    persist: "menu",
  })
  expect(
    renderIsland(app, ":r2:", Other, {}, "load", undefined, { persistProps: false }).attributes,
  ).not.toHaveProperty("persist")
})

test("a render pass that runs an island again keeps its persist id; a second island with that id, a bad id and persistProps alone throw", () => {
  const { app } = islandPage()
  const first = renderIsland(app, ":r0:", Counter, { start: 1 }, "load", undefined, { persist: "player" })
  expect(renderIsland(app, ":r0:", Counter, { start: 1 }, "load", undefined, { persist: "player" })).toBe(first)
  expect(() => renderIsland(app, ":r1:", Other, {}, "load", undefined, { persist: "player" })).toThrow(
    diagnostic("HAMUR_E3037", 'Island persist id "player" is used twice'),
  )
  expect(() => renderIsland(app, ":r2:", Other, {}, "load", undefined, { persist: "" })).toThrow(
    diagnostic("HAMUR_E3033", 'Island Other: persist must be a non-empty string (got "")'),
  )
  expect(() => renderIsland(app, ":r3:", Other, {}, "load", undefined, { persist: 3 as unknown as string })).toThrow(
    diagnostic("HAMUR_E3033", "Island Other: persist must be a non-empty string (got 3)"),
  )
  expect(() => renderIsland(app, ":r4:", Other, {}, "load", undefined, { persistProps: true })).toThrow(
    diagnostic("HAMUR_E3033", "Island Other: persist must be a non-empty string (persistProps needs it)"),
  )
})

test("an island marked with a second library renders through that library's renderComponent and carries its name", async () => {
  const app = appContext()
  const seen: string[] = []
  beginIslandPage(app, {
    file: "app/pages/index.ts",
    library: "html",
    render: async () => (seen.push("html"), { html: "<i>html</i>" }),
    context: { app, url: new URL("http://localhost/"), route: {} as never, baseURL: "/" },
  })
  function Like() {}
  markIsland(Like, "islands/Like", "svelte", {
    renderComponent: async (_component, _props, ctx) => (
      seen.push(`svelte ${ctx.idPrefix}`),
      { html: "<i>svelte</i>" }
    ),
  })
  function Own() {}
  markIsland(Own, "islands/Own")
  const like = renderIsland(app, "a", Like, {})
  const own = renderIsland(app, "b", Own, {})
  expect(like.attributes.library).toBe("svelte")
  expect(own.attributes.library).toBe("html")
  expect([await like.html, await own.html, ...seen]).toEqual(["<i>svelte</i>", "<i>html</i>", "svelte i0", "html"])
})

test("a second-library island of a library the page's render does not hold fails", () => {
  const { app } = islandPage()
  function Like() {}
  markIsland(Like, "islands/Like", "svelte")
  expect(() => renderIsland(app, "a", Like, {})).toThrow(
    diagnostic("HAMUR_E3038", "Island Like is a svelte island, but experimental.islandLibraries does not list svelte"),
  )
})

test("an island marked with its library's server entry renders through it, and its chunk is one of the page's", async () => {
  const app = appContext()
  beginIslandPage(app, {
    file: "app/pages/index.ts",
    library: "html",
    render: async () => ({ html: "<i>html</i>" }),
    context: { app, url: new URL("http://localhost/"), route: {} as never, baseURL: "/" },
  })
  function Like() {}
  markIsland(Like, "islands/Like", "svelte", { renderComponent: async () => ({ html: "<i>svelte</i>" }) })
  function Own() {}
  markIsland(Own, "islands/Own")
  const like = renderIsland(app, "a", Like, {}, "visible")
  const own = renderIsland(app, "b", Own, {})
  expect(await like.html).toBe("<i>svelte</i>")
  expect(renderedIslands(app)).toEqual({
    keys: [
      "islands/Like",
      "island-libraries/svelte",
      "island-directives/visible",
      "islands/Own",
      "island-libraries/html",
    ],
    lazy: ["islands/Like", "island-libraries/svelte"],
    head: [],
    only: [],
    linked: expect.any(Boolean),
  })
  expect(own.attributes.library).toBe("html")
})

test("an island page whose islands are all of another library names no chunk of the page's own library", () => {
  const { app } = islandPage()
  function Hello() {}
  markIsland(Hello, "islands/html/Hello", "html", { renderComponent: async () => ({ html: "<p>html island</p>" }) })
  renderIsland(app, "a", Hello, {})
  expect(renderedIslands(app)).toMatchObject({ keys: ["islands/html/Hello", "island-libraries/html"], lazy: [] })
})

test("the library chunk of an island that waits for a directive waits too, unless another island of the library loads at once", () => {
  const app = appContext()
  beginIslandPage(app, {
    file: "app/pages/index.ts",
    library: "html",
    render: async () => ({ html: "" }),
    context: { app, url: new URL("http://localhost/"), route: {} as never, baseURL: "/" },
  })
  function Like() {}
  markIsland(Like, "islands/Like", "svelte", { renderComponent: async () => ({ html: "" }) })
  function Other() {}
  markIsland(Other, "islands/Other", "svelte", { renderComponent: async () => ({ html: "" }) })
  renderIsland(app, "a", Like, {}, "interaction")
  expect(renderedIslands(app)!.lazy).toEqual(["islands/Like", "island-libraries/svelte"])
  renderIsland(app, "b", Other, {})
  expect(renderedIslands(app)!.lazy).toEqual(["islands/Like"])
})

test("on a fully hydrated page an island of another library renders through it, and one of the page's own library fails", async () => {
  const app = appContext()
  beginIslandPage(app, {
    file: "",
    library: "react",
    render: async () => ({ html: "<i>react</i>" }),
    context: { app, url: new URL("http://localhost/"), route: {} as never, baseURL: "/" },
    full: true,
  })
  function Chart() {}
  markIsland(Chart, "islands/solid/Chart", "solid", { renderComponent: async () => ({ html: "<i>solid</i>" }) })
  function Own() {}
  markIsland(Own, "islands/Own")
  const chart = renderIsland(app, "a", Chart, { n: 1 })
  expect(await chart.html).toBe("<i>solid</i>")
  expect(renderedIslands(app)?.keys).toEqual(["islands/solid/Chart", "island-libraries/solid"])
  expect(() => renderIsland(app, "b", Own, {})).toThrow(
    diagnostic(
      "HAMUR_E3034",
      'Island Own on a fully hydrated page: use defineLazyHydrationComponent for a component that hydrates later, or set meta.hydrate: "islands"',
    ),
  )
})

test("an island reference names its chunk key and library, and the browser's attributes equal the server's but uid and ssr", () => {
  const reference = islandReference("islands/solid/Chart", "solid")
  expect(isIslandReference(reference)).toBe(true)
  expect(isIslandReference({ key: "islands/solid/Chart", library: "solid" })).toBe(false)
  expect(islandReferenceKey(reference)).toBe("islands/solid/Chart")
  const app = appContext()
  beginIslandPage(app, {
    file: "",
    library: "react",
    render: async () => ({ html: "" }),
    context: { app, url: new URL("http://localhost/"), route: {} as never, baseURL: "/" },
    full: true,
  })
  function Chart() {}
  markIsland(Chart, "islands/solid/Chart", "solid", { renderComponent: async () => ({ html: "<i>solid</i>" }) })
  const server = renderIsland(app, "a", Chart, { n: 1 }, "visible", undefined, { persist: "chart" })
  const { uid: _uid, ssr: _ssr, ...rest } = server.attributes
  expect(islandAttributes(reference, { n: 1 }, "visible", { persist: "chart" })).toEqual(rest)
  expect(islandAttributes(Chart as never, { n: 1 }, "visible", { persist: "chart" })).toEqual(rest)
  expect(() => islandAttributes(function Own() {} as never)).toThrow("Island Own is not in app/islands/; move it there")
})

const NO_CODE =
  'Island vue/Chart has no code in the server bundle, because every use of it the build read has on="only"; it was rendered'
const RENDER_IT = 'Render it with on="only", or import it in the file that renders it with another directive'

test('a reference module renders with on="only" as the island\'s module does: the same attributes, no render, no library lookup', () => {
  const { app, calls } = islandPage()
  const reference = markIsland(referenceOnly("islands/vue/Chart"), "islands/vue/Chart", "vue")
  const island = renderIsland(app, "a", reference, { points: [1, 2] }, "only")
  expect(island.html).toBeUndefined()
  expect(island.attributes).toEqual({
    uid: "i0",
    component: "#hamur-chunk/islands/vue/Chart",
    library: "vue",
    on: "only",
    props: island.attributes.props!,
  })
  expect(parse(island.attributes.props!)).toEqual({ points: [1, 2] })
  expect(calls).toEqual([])
  expect(renderedIslands(app)!.keys).toEqual(["islands/vue/Chart", "island-libraries/vue"])
})

test('an own-library reference module renders with on="only" under the page\'s library', () => {
  const { app } = islandPage()
  const reference = markIsland(referenceOnly("islands/Counter"), "islands/Counter")
  expect(renderIsland(app, "a", reference, { start: 1 }, "only").attributes.library).toBe("react")
})

test('an island with on="only" of a library the page\'s render does not hold fails, as one that renders does', () => {
  const { app } = islandPage()
  function Like() {}
  markIsland(Like, "islands/Like", "svelte")
  for (const trigger of ["only", "load"] as const)
    expect(() => renderIsland(app, trigger, Like, {}, trigger)).toThrow(
      diagnostic(
        "HAMUR_E3038",
        "Island Like is a svelte island, but experimental.islandLibraries does not list svelte",
      ),
    )
})

test("a reference module rendered with a trigger that renders fails before anything renders", () => {
  const { app, calls } = islandPage()
  const reference = markIsland(referenceOnly("islands/vue/Chart"), "islands/vue/Chart", "vue")
  expect(() => renderIsland(app, "a", reference, {}, "visible")).toThrow(
    diagnostic("HAMUR_E3075", `${NO_CODE} with on="visible". ${RENDER_IT}`),
  )
  expect(() => renderIsland(app, "b", reference, {}, { media: "(width < 40em)" })).toThrow(
    diagnostic("HAMUR_E3075", `${NO_CODE} with on="media:(width < 40em)". ${RENDER_IT}`),
  )
  expect(calls).toEqual([])
})

test("a reference module called as a component fails", () => {
  const reference = referenceOnly("islands/vue/Chart")
  expect(() => (reference as () => unknown)()).toThrow(
    diagnostic("HAMUR_E3075", `${NO_CODE} as a component. ${RENDER_IT}`),
  )
})

test("a Link an island's own render resolves marks the page linked; one the page renders, or an external one, does not", async () => {
  const before = islandScope()
  setIslandScope(new AsyncLocalStorage())
  try {
    const linking = (where: "island" | "page" | "external") => {
      const app = appContext()
      beginIslandPage(app, {
        file: "app/pages/index.tsx",
        library: "react",
        render: async () => {
          await Promise.resolve()
          if (where === "island") resolveLinkTarget(app, "/about", {})
          if (where === "external") resolveLinkTarget(app, "https://example.com/", {}, undefined, true)
          return { html: "<a>about</a>" }
        },
        context: { app, url: new URL("http://localhost/"), route: {} as never, baseURL: "/" },
      })
      return app
    }
    for (const [where, linked] of [
      ["island", true],
      ["page", false],
      ["external", false],
    ] as const) {
      const app = linking(where)
      if (where === "page") resolveLinkTarget(app, "/about", {})
      await renderIsland(app, ":r0:", Counter, {}).html
      expect(renderedIslands(app)?.linked, where).toBe(linked)
    }
    const only = linking("island")
    renderIsland(only, ":r0:", Counter, {}, "only")
    expect(renderedIslands(only)).toMatchObject({ only: ["react"], linked: false })
  } finally {
    setIslandScope(before)
  }
})

test("after a failed import of the islands runtime the next island loads it again, and the style stays one entry", async () => {
  const app = appContext()
  let styles = 0
  const push = app.head.push.bind(app.head)
  app.head.push = (...args) => (styles++, push(...args))
  const defined: unknown[] = []
  let imports = 0
  const globals = globalThis as Record<string, unknown>
  const saved = { document: globals.document, __hamur_import: globals.__hamur_import }
  const error = console.error
  console.error = () => {}
  globals.document = {}
  globals.__hamur_import = async () => {
    if (++imports === 1) throw new TypeError("Failed to fetch dynamically imported module")
    return { defineIslands: (options: unknown) => void defined.push(options) }
  }
  try {
    connectIslands(app)
    await Bun.sleep(0)
    connectIslands(app)
    await Bun.sleep(0)
    connectIslands(app)
    expect(imports).toBe(2)
    expect(defined).toHaveLength(1)
    expect(styles).toBe(1)
  } finally {
    Object.assign(globals, saved)
    console.error = error
  }
})

test("an island retry still checks every prop key and value before reusing its root", async () => {
  const seen: string[] = []
  const { app, calls } = islandPage({
    taint(value) {
      if (typeof value === "string") seen.push(value)
    },
  })
  let reads = 0
  const props = {
    get label() {
      reads++
      return "a label"
    },
  }
  const first = renderIsland(app, "one", Counter, props, "load", undefined, { persist: "count", persistProps: true })
  await first.html
  const again = renderIsland(app, "one", Counter, props, "load", undefined, { persist: "count", persistProps: true })
  expect(again).toBe(first)
  expect(Object.keys(first.attributes)).toEqual([
    "uid",
    "component",
    "library",
    "on",
    "props",
    "ssr",
    "persist",
    "persist-props",
  ])
  expect(seen).toEqual(["label", "a label", "label", "a label"])
  expect(reads).toBe(4)
  expect(calls).toHaveLength(1)
})
