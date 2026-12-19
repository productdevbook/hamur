import { expect, spyOn, test } from "bun:test"
import type { MdNode } from "./ast.ts"
import { markdownLink, markdownView } from "./view.ts"
import { writeMarkdownView } from "./render.ts"

test("markdownView gives a document's nodes with checked attributes; markdownLink takes app paths only", () => {
  const views = markdownView({
    ast: [
      "root",
      {},
      [
        "p",
        {},
        ["a", { href: "/ü b", title: "t" }, "in"],
        ["a", { href: "//x.y/" }, "proto"],
        ["a", { href: "#top" }, "hash"],
        ["a", { href: "vbscript:x", onclick: "y" }, "bad"],
      ],
    ],
  })
  expect(views).toEqual([
    {
      tag: "p",
      attrs: {},
      children: [
        { tag: "a", attrs: { href: "/%C3%BC%20b", title: "t" }, children: ["in"] },
        { tag: "a", attrs: { href: "//x.y/" }, children: ["proto"] },
        { tag: "a", attrs: { href: "#top" }, children: ["hash"] },
        { tag: "a", attrs: { href: "#" }, children: ["bad"] },
      ],
    },
  ])
  const links = (views[0] as { children: Parameters<typeof markdownLink>[0][] }).children.map(markdownLink)
  expect(links).toEqual([{ to: "/%C3%BC%20b", attrs: { title: "t" } }, undefined, undefined, undefined])
})

test("writeMarkdownView hands internal links and html nodes to the caller", () => {
  const out = writeMarkdownView(
    markdownView(
      [
        ["a", { href: "/a" }, "A"],
        ["a", { href: "https://x.y/" }, "B"],
        ["html", {}, "<b>c</b>"],
      ],
      { html: true },
    ),
    {
      link: (to, attrs, children) => `[${to}|${JSON.stringify(attrs)}|${children}]`,
      raw: (html) => `{${html}}`,
    },
  )
  expect(out).toBe('[/a|{}|A]<a href="https://x.y/">B</a>{<b>c</b>}')
})

test("html nodes are left out unless html is true", () => {
  const ast = ["root", {}, ["p", {}, "a"], ["html", {}, "<script>x()</script>"]] as const
  expect(markdownView(ast as never)).toEqual([{ tag: "p", attrs: {}, children: ["a"] }])
  expect(markdownView(ast as never, { html: true })).toEqual([
    { tag: "p", attrs: {}, children: ["a"] },
    { html: "<script>x()</script>" },
  ])
})

test("only lowercase HTML attribute names and xlink:href become attributes", () => {
  const props = {
    innerHTML: "<img src=x onerror=alert(1)>",
    textContent: "x",
    "prop:innerHTML": "y",
    ".innerHTML": "z",
    style: "color:red",
    key: "k",
    ref: "r",
    onclick: "o",
    "xlink:href": "/a",
    class: "c",
    "data-x": "1",
  }
  expect(markdownView(["p", props, "t"])).toEqual([
    { tag: "p", attrs: { "xlink:href": "/a", class: "c", "data-x": "1" }, children: ["t"] },
  ])
})

test("a component node keeps its props as written, its default slot as children and each named slot apart", () => {
  const [view] = markdownView([
    "card",
    { title: "T", onclick: "x()" },
    ["p", {}, "body"],
    ["template", { slot: "footer" }, "foot"],
    ["template", { slot: "default" }, "more"],
  ])
  expect(view).toMatchObject({
    component: "card",
    props: { title: "T", onclick: "x()" },
    children: [{ tag: "p", attrs: {}, children: ["body"] }, "more"],
  })
  expect({ ...(view as { slots: object }).slots }).toEqual({ footer: ["foot"] })
  expect((view as { attrs?: object }).attrs).toBeUndefined()
  expect(markdownView(["my-card", { onclick: "x()", title: "T" }])[0]).toMatchObject({ attrs: { title: "T" } })
})

test("a component name the renderer's components lack logs once per name, and only when components are given", () => {
  const warn = spyOn(console, "warn").mockImplementation(() => {})
  try {
    markdownView(["c814-view", {}, "a"])
    expect(warn).not.toHaveBeenCalled()
    markdownView(
      [
        ["c814-view", {}, "a"],
        ["c814-view", {}, "b"],
        ["c814-known", {}, "c"],
      ],
      { components: { "c814-known": {} } },
    )
    markdownView(["c814-view", {}, "a"], { components: {} })
    expect(warn.mock.calls).toEqual([['[markdown] no component for "c814-view"']])
  } finally {
    warn.mockRestore()
  }
})

test("writeMarkdownView hands a component its props, its default slot and its named slots as strings", () => {
  const out = writeMarkdownView(
    markdownView(["alert", { type: "info" }, ["p", {}, "<b>"], ["template", { slot: "title" }, "T"]]),
    {
      components: { alert: (props, children, slots) => `[${props.type}|${children}|${JSON.stringify(slots)}]` },
    },
  )
  expect(out).toBe('[info|<p>&lt;b&gt;</p>|{"title":"T"}]')
})

test("a prop named children is no attribute: the html renderer takes children as HTML", () => {
  expect(markdownView(["p", { children: "<img src=x onerror=alert(1)>", id: "a" }] as never)).toEqual([
    { tag: "p", attrs: { id: "a" }, children: [] },
  ])
})

test("what is no node renders nothing, at any depth, and a malformed element does not read as a list", () => {
  const evil = ["callout", { children: "<b>" }]
  const odd = [null, 1, {}, [], [[], {}, evil], ["p", [], evil], ["p", null, evil], ["p"]]
  expect(markdownView(["p", {}, "a", ...odd, "b"] as never)).toEqual([{ tag: "p", attrs: {}, children: ["a", "b"] }])
  for (const value of [
    ...odd.filter((one) => one !== odd[4] && one !== odd[7]),
    ["root", [], evil],
    { ast: ["root", [], evil] },
    undefined,
  ])
    expect(markdownView(value as never)).toEqual([])
  expect(markdownView([["p", {}, "a"], null, "b"] as never)).toEqual([{ tag: "p", attrs: {}, children: ["a"] }, "b"])
})

test("a template outside a component is its content, and only a kebab-case name is a component", () => {
  const slot = (name: string, ...children: MdNode[]): MdNode => ["template", { slot: name }, ...children]
  expect(markdownView(["p", {}, slot("onclick", "x", slot("href", "y"))])).toEqual([
    { tag: "p", attrs: {}, children: ["x", "y"] },
  ])
  expect(markdownView(["callout", {}, slot("title", "T", slot("type", "x"))])).toEqual([
    { component: "callout", props: {}, children: [], slots: { title: ["T", "x"] } },
  ])
  const warn = spyOn(console, "warn").mockImplementation(() => {})
  const components = { "prose:x": 1, "my.el-a": 1, Callout: 1 }
  expect(markdownView(["my.el-a", { onclick: "x", title: "t" }, "a"], { components })).toEqual([
    { tag: "my.el-a", attrs: { title: "t" }, children: ["a"] },
  ])
  expect(markdownView(["Callout", { title: "t" }, "a"], { components })).toEqual(["a"])
  warn.mockRestore()
})
