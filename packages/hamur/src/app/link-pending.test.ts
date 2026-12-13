import { describe, expect, test } from "bun:test"
import { createLinkMarks, linkPending, type PendingAnchor } from "./link-pending.ts"
import type { NavigationState } from "./navigator/index.ts"

const loading = (to?: string): NavigationState => ({
  state: "loading",
  pending: false,
  ...(to === undefined ? {} : { to }),
})
const idle: NavigationState = { state: "idle", pending: false }

class FakeAnchor implements PendingAnchor {
  attrs = new Map<string, string>()
  classes = new Set<string>()
  reads = 0
  constructor(href: string, pendingClass?: string | null) {
    this.attrs.set("href", href)
    if (pendingClass === null) return
    this.attrs.set("data-hamur-prefetch", "hover")
    if (pendingClass !== undefined) this.attrs.set("data-hamur-pending-class", pendingClass)
  }
  getAttribute(name: string) {
    this.reads++
    return this.attrs.get(name) ?? null
  }
  setAttribute(name: string, value: string) {
    this.attrs.set(name, value)
  }
  removeAttribute(name: string) {
    this.attrs.delete(name)
  }
  classList = {
    add: (...tokens: string[]) => tokens.forEach((token) => this.classes.add(token)),
    remove: (...tokens: string[]) => tokens.forEach((token) => this.classes.delete(token)),
    contains: (token: string) => this.classes.has(token),
  }
}

const marked = (anchor: FakeAnchor) =>
  anchor.attrs.get("aria-busy") === "true" && anchor.classes.has("router-link-pending")
const clean = (anchor: FakeAnchor) => !anchor.attrs.has("aria-busy") && anchor.classes.size === 0

describe("linkPending", () => {
  test("path and query equal the target of a navigation in flight", () => {
    expect(linkPending("/blog?page=2", loading("/blog?page=2"))).toBe(true)
    expect(linkPending("/blog", loading("/blog?page=2"))).toBe(false)
    expect(linkPending("/blog?page=3", loading("/blog?page=2"))).toBe(false)
    expect(linkPending("/other", loading("/blog"))).toBe(false)
  })

  test("the hash is left out on both sides", () => {
    expect(linkPending("/blog#top", loading("/blog"))).toBe(true)
    expect(linkPending("/blog", loading("/blog#comments"))).toBe(true)
    expect(linkPending("/blog?x=1#a", loading("/blog?x=1#b"))).toBe(true)
  })

  test("a based href is compared with the based target, and an absolute one of another origin never matches", () => {
    expect(linkPending("/app/blog", loading("/app/blog"))).toBe(true)
    expect(linkPending("/blog", loading("/app/blog"))).toBe(false)
    expect(linkPending("https://elsewhere.test/blog", loading("/blog"))).toBe(false)
    expect(linkPending("#/blog", loading("/blog"))).toBe(true)
  })

  test("a hash-history href is put under the base, as the navigation's target is", () => {
    expect(linkPending("#/blog", loading("/app/blog"), "/app/")).toBe(true)
    expect(linkPending("#/blog?x=1#top", loading("/app/blog?x=1"), "/app/")).toBe(true)
    expect(linkPending("#/blog", loading("/blog"), "/app/")).toBe(false)
    expect(linkPending("#/other", loading("/app/blog"), "/app/")).toBe(false)
  })

  test("the URL asked for matches as well as the one the navigation runs", () => {
    const state: NavigationState = { state: "loading", pending: false, to: "/new/a", requested: "/Old/A/" }
    expect(linkPending("/Old/A/", state)).toBe(true)
    expect(linkPending("/new/a", state)).toBe(true)
    expect(linkPending("/old/a", state)).toBe(false)
  })

  test("no navigation in flight, or no target, is never pending", () => {
    expect(linkPending("/blog", idle)).toBe(false)
    expect(linkPending("/blog", { state: "idle", to: "/blog" })).toBe(false)
    expect(linkPending("/blog", loading())).toBe(false)
  })

  test("a redirect moves the rule to the new target", () => {
    expect(linkPending("/new", loading("/old"))).toBe(false)
    expect(linkPending("/old", loading("/new"))).toBe(false)
    expect(linkPending("/new", loading("/new"))).toBe(true)
  })
})

describe("createLinkMarks", () => {
  const rootOf = (anchors: FakeAnchor[]) => ({
    querySelectorAll: (selector: string) =>
      selector.startsWith("a[data-hamur-prefetch]")
        ? anchors.filter(
            (anchor) => anchor.attrs.has("data-hamur-prefetch") || anchor.attrs.has("data-hamur-pending-class"),
          )
        : [],
  })

  test("marks the matching anchor on start and takes both marks off at the end", () => {
    const a = new FakeAnchor("/a")
    const b = new FakeAnchor("/b")
    const marks = createLinkMarks(rootOf([a, b]))
    marks.sync(loading("/a"))
    expect(marked(a)).toBe(true)
    expect(clean(b)).toBe(true)
    marks.sync(idle)
    expect(clean(a)).toBe(true)
  })

  test("a custom class goes on, several tokens included", () => {
    const a = new FakeAnchor("/a", "busy loading")
    const marks = createLinkMarks(rootOf([a]))
    marks.sync(loading("/a"))
    expect([...a.classes]).toEqual(["busy", "loading"])
    marks.sync(idle)
    expect(a.classes.size).toBe(0)
  })

  test("an anchor without data-hamur-pending-class is not touched", () => {
    const a = new FakeAnchor("/a", null)
    createLinkMarks(rootOf([a])).sync(loading("/a"))
    expect(clean(a)).toBe(true)
  })

  test("a redirect moves the marks to the anchors of the new target", () => {
    const old = new FakeAnchor("/old")
    const target = new FakeAnchor("/new")
    const marks = createLinkMarks(rootOf([old, target]))
    marks.sync(loading("/old"))
    marks.sync(loading("/new"))
    expect(clean(old)).toBe(true)
    expect(marked(target)).toBe(true)
    marks.sync(idle)
    expect(clean(target)).toBe(true)
  })

  test("an aria-busy and a class the app set survive the navigation", () => {
    const busy = new FakeAnchor("/a")
    busy.attrs.set("aria-busy", "false")
    const classed = new FakeAnchor("/b")
    classed.classes.add("router-link-pending")
    const marks = createLinkMarks(rootOf([busy, classed]))
    marks.sync(loading("/a"))
    expect(busy.getAttribute("aria-busy")).toBe("false")
    expect(busy.classes.has("router-link-pending")).toBe(true)
    marks.sync(loading("/b"))
    expect(classed.getAttribute("aria-busy")).toBe("true")
    marks.sync(idle)
    expect(busy.getAttribute("aria-busy")).toBe("false")
    expect(busy.classes.size).toBe(0)
    expect(classed.classes.has("router-link-pending")).toBe(true)
    expect(classed.attrs.has("aria-busy")).toBe(false)
  })

  test("an anchor that appears while the navigation runs is marked by the next sync, and one that lost its class gets it back", () => {
    const anchors = [new FakeAnchor("/a")]
    const marks = createLinkMarks(rootOf(anchors))
    marks.sync(loading("/a"))
    const added = new FakeAnchor("/a")
    anchors.push(added)
    anchors[0]!.classes.clear()
    marks.sync(loading("/a"))
    expect(marked(added)).toBe(true)
    expect(marked(anchors[0]!)).toBe(true)
    marks.sync(idle)
    expect(anchors.every(clean)).toBe(true)
  })

  test("a hash-history anchor is marked under a base", () => {
    const a = new FakeAnchor("#/blog")
    const marks = createLinkMarks(rootOf([a]), "/app/")
    marks.sync(loading("/app/blog"))
    expect(marked(a)).toBe(true)
  })

  test("clear leaves nothing marked", () => {
    const a = new FakeAnchor("/a")
    const marks = createLinkMarks(rootOf([a]))
    marks.sync(loading("/a"))
    marks.clear()
    expect(clean(a)).toBe(true)
  })

  test("a root or an element without the methods it needs is skipped", () => {
    expect(() => createLinkMarks({}).sync(loading("/a"))).not.toThrow()
    const bare = { getAttribute: () => "/a" }
    expect(() => createLinkMarks({ querySelectorAll: () => [bare] }).sync(loading("/a"))).not.toThrow()
  })
})

describe("createLinkMarks reads only the anchors that can name the target", () => {
  const RELATIVE = ':not([href^="/"], [href^="#"], [href*=":"])'
  /** The two forms of selector `sync` writes, read from the anchors' own maps so they count no `getAttribute`. */
  function matches(anchor: FakeAnchor, part: string): boolean {
    const attribute = /^a\[([\w-]+)\]/.exec(part)?.[1]
    const href = anchor.attrs.get("href")
    if (!attribute || !anchor.attrs.has(attribute) || href === undefined) return false
    const prefix = /\[href\^="((?:[^"\\]|\\.)*)"\]$/.exec(part)?.[1]
    if (prefix !== undefined) return href.startsWith(prefix.replace(/\\(.)/g, "$1"))
    if (part.endsWith(RELATIVE)) return !href.startsWith("/") && !href.startsWith("#") && !href.includes(":")
    throw new Error(`unexpected selector: ${part}`)
  }
  const selectingRoot = (anchors: FakeAnchor[]) => {
    const selectors: string[] = []
    return {
      selectors,
      querySelectorAll(selector: string) {
        selectors.push(selector)
        const parts = selector.split(/,\s*(?=a\[)/)
        return anchors.filter((anchor) => parts.some((part) => matches(anchor, part)))
      },
    }
  }
  const savedLocation = Object.getOwnPropertyDescriptor(globalThis, "location")
  const at = (href: string) =>
    Object.defineProperty(globalThis, "location", { configurable: true, writable: true, value: { href } })
  const restore = () => {
    if (savedLocation) Object.defineProperty(globalThis, "location", savedLocation)
    else delete (globalThis as Record<string, unknown>).location
  }
  const pageOf500 = () => {
    const named = {
      a: new FakeAnchor("/docs/a"),
      slash: new FakeAnchor("/docs/a/"),
      origin: new FakeAnchor("https://docs.test/docs/a?x=1"),
      ab: new FakeAnchor("/docs/ab"),
      b: new FakeAnchor("/docs/b"),
    }
    const others = Array.from({ length: 495 }, (_, index) => new FakeAnchor(`/docs/page-${index}`))
    return { named, others, anchors: [...Object.values(named), ...others] }
  }

  test("a sidebar of 500 links: the target's spellings are marked, a longer path is not, and the other anchors are never read", () => {
    at("https://docs.test/docs/start")
    try {
      for (const [to, hit] of [
        ["/docs/a", "a"],
        ["/docs/a/", "slash"],
        ["/docs/a?x=1", "origin"],
      ] as const) {
        const { named, others, anchors } = pageOf500()
        const root = selectingRoot(anchors)
        const marks = createLinkMarks(root)
        marks.sync(loading(to))
        expect(root.selectors).toHaveLength(1)
        expect(root.selectors[0]).toContain('[href^="/docs/a')
        expect(root.selectors[0]).toContain('[href^="https://docs.test/docs/a')
        for (const [name, anchor] of Object.entries(named)) expect(marked(anchor), `${to} ${name}`).toBe(name === hit)
        expect(others.every((anchor) => anchor.reads === 0)).toBe(true)
        expect(named.b.reads).toBe(0)
        marks.sync(idle)
        expect(Object.values(named).every(clean)).toBe(true)
      }
    } finally {
      restore()
    }
  })

  test("a second sync moves the marks to the new target", () => {
    at("https://docs.test/docs/start")
    try {
      const { named, others, anchors } = pageOf500()
      const marks = createLinkMarks(selectingRoot(anchors))
      marks.sync(loading("/docs/a"))
      expect(marked(named.a)).toBe(true)
      marks.sync(loading("/docs/b"))
      expect(clean(named.a)).toBe(true)
      expect(marked(named.b)).toBe(true)
      expect(others.every((anchor) => anchor.reads === 0)).toBe(true)
      marks.sync(idle)
      expect(clean(named.b)).toBe(true)
    } finally {
      restore()
    }
  })

  test("a page-relative href and a hash-history href under a base are found", () => {
    at("https://docs.test/docs/b/c")
    try {
      const relative = new FakeAnchor("../a")
      const marks = createLinkMarks(selectingRoot([relative, new FakeAnchor("/docs/c")]))
      marks.sync(loading("/docs/a"))
      expect(marked(relative)).toBe(true)

      const hashed = new FakeAnchor("#/blog")
      const other = new FakeAnchor("#/news")
      createLinkMarks(selectingRoot([hashed, other]), "/app/").sync(loading("/app/blog"))
      expect(marked(hashed)).toBe(true)
      expect(other.reads).toBe(0)
    } finally {
      restore()
    }
  })

  test("the URL asked for before a rewrite is searched as well as the one the navigation runs", () => {
    at("https://docs.test/")
    try {
      const old = new FakeAnchor("/Old/A/")
      const target = new FakeAnchor("/new/a")
      const marks = createLinkMarks(selectingRoot([old, target, new FakeAnchor("/x")]))
      marks.sync({ state: "loading", pending: false, to: "/new/a", requested: "/Old/A/" })
      expect(marked(old)).toBe(true)
      expect(marked(target)).toBe(true)
    } finally {
      restore()
    }
  })
})
