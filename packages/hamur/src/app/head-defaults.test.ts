import { describe, expect, test } from "bun:test"
import { createAppHandler, type LazyRoute } from "../runtime/handler.ts"
import type { RenderContext } from "../adapter/types.ts"
import { resolveSite, siteBase, type SiteConfig } from "../shared/site.ts"
import { createHead, type HeadDocument, type HeadElement, type HeadInput } from "./head.ts"
import { canonicalURL, siteHeadInput, syncSiteHead, type SiteHeadPage } from "./head-defaults.ts"

const site = (input: Parameters<typeof siteBase>[0] = {}): SiteConfig =>
  resolveSite(siteBase({ url: "https://example.com", name: "Example", ...input }, "production"), {}, "bun")

const page = (pathname: string, search = "", more: Partial<SiteHeadPage> = {}): SiteHeadPage => ({
  baseURL: "/",
  pathname,
  search,
  ...more,
})

function render(config: SiteConfig, at: SiteHeadPage, ...entries: HeadInput[]): string {
  const head = createHead({ site: config, baseURL: at.baseURL })
  const defaults = siteHeadInput(config, at)
  if (defaults) head.push(defaults, { layer: "base" })
  for (const entry of entries) head.push(entry)
  return head.render().head.join("\n")
}

describe("canonical", () => {
  test("drops the query except canonicalQuery names, in the URL's order", () => {
    expect(canonicalURL(site(), page("/blog/my-post", "?utm=x&page=2"))).toBe("https://example.com/blog/my-post")
    expect(canonicalURL(site({ canonicalQuery: ["page", "tag"] }), page("/blog", "?tag=b&utm=x&page=2"))).toBe(
      "https://example.com/blog?tag=b&page=2",
    )
  })

  test("the slash follows app.trailingSlash", () => {
    expect(canonicalURL(site(), page("/blog/", "", { trailingSlash: "redirect" }))).toBe("https://example.com/blog")
    expect(canonicalURL(site(), page("/blog", "", { trailingSlash: "always" }))).toBe("https://example.com/blog/")
    expect(canonicalURL(site(), page("/", "", { trailingSlash: "ignore" }))).toBe("https://example.com/")
  })

  test("app.baseURL sits between the origin and the path", () => {
    expect(canonicalURL(site(), page("/docs/guide/", "", { baseURL: "/docs/" }))).toBe("https://example.com/docs/guide")
    expect(canonicalURL(site({ url: undefined }), page("/a"))).toBeUndefined()
  })
})

describe("defaults", () => {
  test("canonical, og:url, og:site_name, og:type, and the title template", () => {
    const html = render(site(), page("/blog/my-post", "?utm=x"), { title: "My Post" })
    expect(html).toContain('<link rel="canonical" href="https://example.com/blog/my-post" data-hamur-head>')
    expect(html).toContain('<meta property="og:url" content="https://example.com/blog/my-post" data-hamur-head>')
    expect(html).toContain('<meta property="og:site_name" content="Example" data-hamur-head>')
    expect(html).toContain('<meta property="og:type" content="website" data-hamur-head>')
    expect(html).toContain("<title>My Post | Example</title>")
  })

  test("a page without a title renders the site name alone", () => {
    expect(render(site(), page("/"))).toContain("<title>Example</title>")
  })

  test("site.description is the default description and a page's wins", () => {
    expect(render(site({ description: "Notes" }), page("/"))).toContain(
      '<meta name="description" content="Notes" data-hamur-head>',
    )
    const own = render(site({ description: "Notes" }), page("/"), { meta: [{ name: "description", content: "Own" }] })
    expect(own).toContain('content="Own"')
    expect(own).not.toContain("Notes")
  })

  test("a page's own canonical, og:url, og:type and title template win", () => {
    const html = render(site(), page("/a"), {
      title: "A",
      titleTemplate: "%s - X",
      link: [{ rel: "canonical", href: "https://example.com/own" }],
      meta: [
        { property: "og:url", content: "https://example.com/own" },
        { property: "og:type", content: "article" },
      ],
    })
    expect(html.match(/rel="canonical"/g)).toHaveLength(1)
    expect(html).toContain('href="https://example.com/own"')
    expect(html).not.toContain("https://example.com/a")
    expect(html).toContain('content="article"')
    expect(html).toContain("<title>A - X</title>")
  })

  test("an error page has no canonical and no og:url", () => {
    const html = render(site(), page("/missing", "", { error: true }), { title: "404 Not found" })
    expect(html).not.toContain("canonical")
    expect(html).not.toContain("og:url")
    expect(html).toContain("og:site_name")
  })

  test("headDefaults: false pushes nothing and adds no twitter card", () => {
    const config = site({ headDefaults: false })
    expect(siteHeadInput(config, page("/"))).toBeUndefined()
    const html = render(config, page("/"), {
      title: "T",
      meta: [{ property: "og:image", content: "https://example.com/a.png" }],
    })
    expect(html).not.toContain("twitter:card")
    expect(html).toContain("<title>T</title>")
  })

  test("without site.name there is no template and no og:site_name", () => {
    const html = render(site({ name: undefined }), page("/"), { title: "T" })
    expect(html).toContain("<title>T</title>")
    expect(html).not.toContain("og:site_name")
  })
})

describe("twitter card and absolute URLs", () => {
  test("an og:image adds summary_large_image unless the page sets a card", () => {
    expect(render(site(), page("/"), { meta: [{ property: "og:image", content: "/og.png" }] })).toContain(
      '<meta name="twitter:card" content="summary_large_image" data-hamur-head>',
    )
    expect(
      render(site(), page("/"), {
        meta: [
          { property: "og:image", content: "/og.png" },
          { name: "twitter:card", content: "summary" },
        ],
      }),
    ).not.toContain("summary_large_image")
    expect(render(site(), page("/"))).not.toContain("twitter:card")
  })

  test("relative image, og:url, canonical and alternate URLs resolve against site.url", () => {
    const html = render(site(), page("/"), {
      meta: [
        { property: "og:image", content: "/og.png" },
        { name: "twitter:image", content: "/tw.png" },
        { property: "og:url", content: "/x" },
      ],
      link: [
        { rel: "canonical", href: "/c" },
        { rel: "alternate", hreflang: "tr", href: "/tr" },
        { rel: "icon", href: "/icon.png" },
      ],
    })
    for (const text of [
      'content="https://example.com/og.png"',
      'content="https://example.com/tw.png"',
      'content="https://example.com/x"',
      'href="https://example.com/c"',
      'href="https://example.com/tr"',
    ])
      expect(html).toContain(text)
    expect(html).toContain('href="/icon.png"')
  })

  test("a relative URL resolves under app.baseURL, an absolute one stays", () => {
    const html = render(site(), page("/docs/", "", { baseURL: "/docs/" }), {
      meta: [
        { property: "og:image", content: "og.png" },
        { name: "twitter:image", content: "https://cdn.test/a.png" },
      ],
    })
    expect(html).toContain('content="https://example.com/docs/og.png"')
    expect(html).toContain('content="https://cdn.test/a.png"')
  })

  test("without site.url a value stays as written", () => {
    expect(
      render(site({ url: undefined }), page("/"), { meta: [{ property: "og:image", content: "/og.png" }] }),
    ).toContain('content="/og.png"')
  })
})

interface FakeEl extends HeadElement {
  attrs: Map<string, string>
  children: FakeEl[]
  append(child: HeadElement): void
  querySelectorAll(selector: string): FakeEl[]
}

function fakeEl(tagName: string): FakeEl {
  const attrs = new Map<string, string>()
  const el: FakeEl = {
    tagName: tagName.toUpperCase(),
    textContent: "",
    attrs,
    children: [],
    getAttributeNames: () => [...attrs.keys()],
    getAttribute: (name) => attrs.get(name) ?? null,
    setAttribute: (name, value) => void attrs.set(name, String(value)),
    removeAttribute: (name) => void attrs.delete(name),
    remove() {
      for (const holder of holders) holder.children = holder.children.filter((child) => child !== el)
    },
    append(child) {
      el.children.push(child as FakeEl)
      holders.add(el)
    },
    querySelectorAll: (selector) => el.children.filter((child) => child.attrs.has(selector.slice(1, -1))),
  }
  return el
}
const holders = new Set<FakeEl>()

describe("client navigation", () => {
  test("the canonical and og:url follow the page after each navigation", () => {
    const document = {
      title: "",
      head: fakeEl("head"),
      documentElement: fakeEl("html"),
      body: fakeEl("body"),
      createElement: fakeEl,
    } as unknown as HeadDocument & { head: FakeEl }
    const config = site({ canonicalQuery: ["page"] })
    const head = createHead({ document, site: config, baseURL: "/" })
    expect(syncSiteHead(head, config, page("/blog/a", "?utm=x"), true)).toBe(true)
    head.push({ title: "A" })
    head.apply()
    const read = (name: string, value: string, attr: string) =>
      document.head.children.find((el) => el.attrs.get(name) === value)?.attrs.get(attr)
    expect(read("rel", "canonical", "href")).toBe("https://example.com/blog/a")
    expect(read("property", "og:url", "content")).toBe("https://example.com/blog/a")
    expect(document.title).toBe("A | Example")
    expect(syncSiteHead(head, config, page("/blog/a", "?utm=y"))).toBe(false)
    expect(syncSiteHead(head, config, page("/blog/b", "?page=2"))).toBe(true)
    head.apply()
    expect(read("rel", "canonical", "href")).toBe("https://example.com/blog/b?page=2")
    expect(read("property", "og:url", "content")).toBe("https://example.com/blog/b?page=2")
    expect(document.head.children.filter((el) => el.attrs.get("rel") === "canonical")).toHaveLength(1)
  })
})

const route = (name: string, path: string): LazyRoute => ({
  name,
  path,
  children: [],
  component: async () => ({ default: name }),
})

describe("server render", () => {
  function serve(
    config: SiteConfig | undefined,
    render?: (ctx: RenderContext) => void,
    options: { baseURL?: string } = {},
  ) {
    const made = createAppHandler({
      routes: [route("post", "/blog/:slug"), route("home", "/")],
      adapter: { render: async (ctx: RenderContext) => (render?.(ctx), { body: "<p>page</p>" }) },
      rootId: "r",
      errorPage: () => "error",
      server: { logLevel: "silent" },
      ...(config
        ? {
            site: siteBase(
              { url: config.url, name: config.name, canonicalQuery: [...config.canonicalQuery] },
              "production",
            ),
          }
        : {}),
      ...options,
    })
    return (path: string) => made.fetch(new Request(`http://localhost${path}`, { headers: { accept: "text/html" } }))
  }

  test("a page gets the canonical, og:site_name and the site template", async () => {
    const html = await (
      await serve(site(), (ctx) => void ctx.head.push({ title: "My Post" }))("/blog/my-post?utm=x")
    ).text()
    expect(html).toContain('<link rel="canonical" href="https://example.com/blog/my-post" data-hamur-head>')
    expect(html).toContain('<meta property="og:site_name" content="Example" data-hamur-head>')
    expect(html).toContain("<title>My Post | Example</title>")
  })

  test("an unmatched path renders the error page without a canonical", async () => {
    const html = await (await serve(site())("/nope")).text()
    expect(html).not.toContain('rel="canonical"')
  })

  test("a relative og:image from the page renders absolute", async () => {
    const html = await (
      await serve(site(), (ctx) => void ctx.head.push({ meta: [{ property: "og:image", content: "/og.png" }] }))("/")
    ).text()
    expect(html).toContain('<meta property="og:image" content="https://example.com/og.png" data-hamur-head>')
    expect(html).toContain('name="twitter:card" content="summary_large_image"')
  })
})
