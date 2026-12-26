import { describe, expect, test } from "bun:test"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import {
  createHead,
  fixedHead,
  holdApply,
  inlineScriptsOf,
  sanitizeHead,
  scriptDigestsOf,
  seoMetaToHead,
  SEO_META_KEYS,
  preloadPageScripts,
  takePageScripts,
  type HeadDocument,
  type HeadElement,
  type HeadInput,
  type SeoMetaInput,
} from "./head.ts"
import { setHeadNoindex } from "./head-noindex.ts"
import type { SiteConfig } from "../shared/site.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"

/** The `csp-nonce` meta a fake head answers with, counting its reads. */
interface NonceMeta {
  nonce: string
  reads: number
}

function fakeElement(tagName: string, children?: FakeElement[], meta?: NonceMeta): FakeElement {
  const attrs = new Map<string, string>()
  const el: FakeElement = {
    tagName: tagName.toUpperCase(),
    textContent: "",
    attrs,
    parent: undefined,
    getAttributeNames: () => [...attrs.keys()],
    getAttribute: (name) => attrs.get(name) ?? null,
    setAttribute: (name, value) => void attrs.set(name, String(value)),
    removeAttribute: (name) => void attrs.delete(name),
    get isConnected() {
      return el.parent !== undefined
    },
    remove() {
      if (el.parent) el.parent.children.splice(el.parent.children.indexOf(el), 1)
      el.parent = undefined
    },
    children: children ?? [],
    append(child) {
      ;(child as FakeElement).remove()
      ;(child as FakeElement).parent = el
      el.children.push(child as FakeElement)
    },
    prepend(child) {
      ;(child as FakeElement).parent = el
      el.children.unshift(child as FakeElement)
    },
    querySelectorAll(selector) {
      if (selector === 'meta[property="csp-nonce"]') {
        if (!meta) return []
        meta.reads++
        return [Object.assign(fakeElement("meta"), { nonce: meta.nonce })]
      }
      const name = selector.slice(1, -1)
      return el.children.filter((child) => child.attrs.has(name))
    },
  }
  for (const child of el.children) child.parent = el
  return el
}

interface FakeElement extends HeadElement {
  attrs: Map<string, string>
  parent: FakeElement | undefined
  children: FakeElement[]
  append(child: HeadElement): void
  prepend(child: HeadElement): void
  querySelectorAll(selector: string): FakeElement[]
}

function fakeDocument(meta?: NonceMeta) {
  const head = fakeElement("head", undefined, meta)
  const html = fakeElement("html")
  const body = fakeElement("body")
  const doc: HeadDocument & { head: FakeElement; documentElement: FakeElement; body: FakeElement } = {
    title: "original",
    head,
    documentElement: html,
    body,
    createElement: (name) => fakeElement(name),
  }
  return doc
}

describe("stacking and keys", () => {
  test("a base-layer entry sits below earlier entries and loses to them", () => {
    const head = createHead()
    head.push({ title: "page", meta: [{ name: "description", content: "page" }] })
    head.push(
      {
        title: "404 Not Found",
        meta: [
          { name: "description", content: "error" },
          { name: "robots", content: "none" },
        ],
      },
      { layer: "base" },
    )
    expect(head.render().head).toEqual([
      "<title>page</title>",
      '<meta name="description" content="page" data-hamur-head>',
      '<meta name="robots" content="none" data-hamur-head>',
    ])
  })

  test("later entries win for the same meta name, keeping the first position", () => {
    const head = createHead()
    head.push({
      meta: [
        { name: "description", content: "config" },
        { name: "robots", content: "all" },
      ],
    })
    head.push({ meta: [{ name: "description", content: "page" }] })
    expect(head.render().head).toEqual([
      '<meta name="description" content="page" data-hamur-head>',
      '<meta name="robots" content="all" data-hamur-head>',
    ])
  })

  test("links of one rel and href are told apart by hreflang and media; equal links stay one", () => {
    const head = createHead()
    head.push({
      link: [
        { rel: "alternate", hreflang: "en", href: "https://example.com/" },
        { rel: "alternate", hreflang: "de", href: "https://example.com/de" },
        { rel: "alternate", hreflang: "x-default", href: "https://example.com/" },
        { rel: "alternate", media: "only screen", href: "https://example.com/m" },
        { rel: "alternate", media: "print", href: "https://example.com/m" },
      ],
    })
    head.push({ link: [{ rel: "alternate", hreflang: "en", href: "https://example.com/", title: "English" }] })
    expect(head.render().head).toEqual([
      '<link rel="alternate" hreflang="en" href="https://example.com/" title="English" data-hamur-head>',
      '<link rel="alternate" hreflang="de" href="https://example.com/de" data-hamur-head>',
      '<link rel="alternate" hreflang="x-default" href="https://example.com/" data-hamur-head>',
      '<link rel="alternate" media="only screen" href="https://example.com/m" data-hamur-head>',
      '<link rel="alternate" media="print" href="https://example.com/m" data-hamur-head>',
    ])
  })

  test("an href that reads like another link's rel, href and media is a link of its own", () => {
    const head = createHead()
    const link = [
      { rel: "alternate", media: "print", href: "/x?value=1" },
      { rel: "alternate", href: "/x?value=1|media=print" },
      { rel: "alternate", hreflang: "en", media: "print", href: "/y" },
      { rel: "alternate", hreflang: "en|media=print", href: "/y" },
    ]
    head.push({ link })
    expect(head.render().head).toHaveLength(link.length)
  })

  test("meta keys: property, http-equiv and charset are separate from name", () => {
    const head = createHead()
    head.push({
      meta: [
        { name: "x", content: "1" },
        { property: "x", content: "2" },
        { "http-equiv": "x", content: "3" },
        { charset: "utf-8" },
      ],
    })
    head.push({ meta: [{ charset: "latin1" }, { property: "x", content: "4" }] })
    const html = head.render().head
    expect(html).toHaveLength(4)
    expect(html[0]).toBe('<meta charset="latin1" data-hamur-head>')
    expect(html).toContain('<meta property="x" content="4" data-hamur-head>')
  })

  test("link: canonical is keyed by rel, others by rel and href", () => {
    const head = createHead()
    head.push({
      link: [
        { rel: "canonical", href: "/a" },
        { rel: "icon", href: "/1.ico" },
        { rel: "icon", href: "/2.ico" },
      ],
    })
    head.push({
      link: [
        { rel: "canonical", href: "/b" },
        { rel: "icon", href: "/1.ico", type: "image/x-icon" },
      ],
    })
    expect(head.render().head).toEqual([
      '<link rel="canonical" href="/b" data-hamur-head>',
      '<link rel="icon" href="/1.ico" type="image/x-icon" data-hamur-head>',
      '<link rel="icon" href="/2.ico" data-hamur-head>',
    ])
  })

  test("key overrides the default key and is not rendered", () => {
    const head = createHead()
    head.push({ meta: [{ name: "a", content: "1", key: "k" }] })
    head.push({ meta: [{ name: "b", content: "2", key: "k" }] })
    expect(head.render().head).toEqual(['<meta name="b" content="2" data-hamur-head>'])
  })

  test("an own __proto__ key from parsed input stays an attribute and does not act as charset", () => {
    const head = createHead()
    head.push({ meta: [{ charset: "utf-8" }, JSON.parse('{"name":"a","content":"b","__proto__":{"charset":"x"}}')] })
    expect(head.render().head).toEqual([
      '<meta charset="utf-8" data-hamur-head>',
      '<meta name="a" content="b" __proto__="[object Object]" data-hamur-head>',
    ])
  })

  test("tags without a key are all kept", () => {
    const head = createHead()
    head.push({ style: [{ innerHTML: "a{}" }, { innerHTML: "b{}" }], script: [{ innerHTML: "1" }, { innerHTML: "2" }] })
    expect(head.render().head).toHaveLength(4)
  })

  test("charset and viewport come first, then the title", () => {
    const head = createHead()
    head.push({
      meta: [{ name: "description", content: "d" }, { name: "viewport", content: "v" }, { charset: "utf-8" }],
      title: "T",
    })
    const out = head.render().head
    expect(out[0]).toContain("charset")
    expect(out[1]).toContain("viewport")
    expect(out[2]).toBe("<title>T</title>")
    expect(out[3]).toContain("description")
  })

  test("htmlAttrs and bodyAttrs merge across entries, later wins", () => {
    const head = createHead()
    head.push({ htmlAttrs: { lang: "en", dir: "ltr" }, bodyAttrs: { class: "a" } })
    head.push({ htmlAttrs: { lang: "tr" }, bodyAttrs: { class: "b" } })
    const out = head.render()
    expect(out.htmlAttrs).toBe('lang="tr" dir="ltr" data-hamur-head-attrs="dir,lang"')
    expect(out.bodyAttrs).toBe('class="b" data-hamur-head-attrs="class"')
  })
})

describe("arrayable meta", () => {
  const images = [
    { property: "og:image", content: "a" },
    { property: "og:image", content: "b" },
  ]
  const tags = [
    { property: "article:tag", content: "x" },
    { property: "article:tag", content: "y" },
  ]

  test("repeats of og:image and article:tag in one entry are all kept, in order", () => {
    const head = createHead()
    head.push({ meta: [images[0]!, tags[0]!, images[1]!, tags[1]!] })
    expect(head.render().head).toEqual([
      '<meta property="og:image" content="a" data-hamur-head>',
      '<meta property="og:image" content="b" data-hamur-head>',
      '<meta property="article:tag" content="x" data-hamur-head>',
      '<meta property="article:tag" content="y" data-hamur-head>',
    ])
  })

  test("a later entry with one og:image replaces the whole group", () => {
    const head = createHead()
    head.push({ meta: images })
    head.push({ meta: [{ property: "og:image", content: "c" }] })
    expect(head.render().head).toEqual(['<meta property="og:image" content="c" data-hamur-head>'])
  })

  test("a key makes a tag its own: it replaces only that key", () => {
    const head = createHead()
    head.push({
      meta: [
        { property: "og:image", content: "a", key: "hero" },
        { property: "og:image", content: "b" },
        { property: "og:image", content: "c" },
      ],
    })
    head.push({ meta: [{ property: "og:image", content: "d", key: "hero" }] })
    expect(head.render().head).toEqual([
      '<meta property="og:image" content="d" data-hamur-head>',
      '<meta property="og:image" content="b" data-hamur-head>',
      '<meta property="og:image" content="c" data-hamur-head>',
    ])
  })

  test("a key that is not arrayable still keeps the last: description twice gives one", () => {
    const head = createHead()
    head.push({
      meta: [
        { name: "description", content: "a" },
        { name: "description", content: "b" },
      ],
    })
    expect(head.render().head).toEqual(['<meta name="description" content="b" data-hamur-head>'])
  })

  test("twitter:image and its sub-keys repeat, other twitter keys do not", () => {
    const head = createHead()
    head.push({
      meta: [
        { name: "twitter:image", content: "a" },
        { name: "twitter:image", content: "b" },
        { name: "twitter:image:alt", content: "c" },
        { name: "twitter:image:alt", content: "d" },
        { name: "twitter:card", content: "e" },
        { name: "twitter:card", content: "f" },
        { name: "theme-color", content: "g" },
        { name: "theme-color", content: "h" },
      ],
    })
    expect(head.render().head).toHaveLength(7)
  })
})

describe("structured properties", () => {
  const meta = (property: string, content: string) => ({ property, content })
  const tag = (property: string, content: string) =>
    `<meta property="${property}" content="${content}" data-hamur-head>`

  test("a changed tag of one image keeps the reused tags of the others after it on apply()", () => {
    const doc = fakeDocument()
    const head = createHead({ document: doc })
    const images = (first: string, width: string) => ({
      meta: [
        meta("og:image", first),
        meta("og:image:width", width),
        meta("og:image", "b"),
        meta("og:image:width", "2"),
      ],
    })
    const page = head.push(images("a", "1"))
    const contents = () => doc.head.children.map((el) => el.getAttribute("content"))
    head.apply()
    page.patch(images("a", "3"))
    head.apply()
    expect(contents()).toEqual(["a", "3", "b", "2"])
    page.patch(images("c", "3"))
    head.apply()
    expect(contents()).toEqual(["c", "3", "b", "2"])
  })

  test("two images with their sizes stay interleaved in written order", () => {
    const head = createHead()
    head.push({
      meta: [meta("og:image", "a"), meta("og:image:width", "1"), meta("og:image", "b"), meta("og:image:width", "2")],
    })
    expect(head.render().head).toEqual([
      tag("og:image", "a"),
      tag("og:image:width", "1"),
      tag("og:image", "b"),
      tag("og:image:width", "2"),
    ])
  })

  test("a later entry that sets og:image replaces the group, width and alt included", () => {
    const head = createHead()
    head.push({
      meta: [meta("og:image", "/folder.png"), meta("og:image:width", "1200"), meta("og:image:alt", "folder")],
    })
    head.push({ meta: [meta("og:image", "/page.png")] })
    expect(head.render().head).toEqual([tag("og:image", "/page.png")])
  })

  test("a later entry with no og:image leaves the group alone", () => {
    const head = createHead()
    head.push({ meta: [meta("og:image", "/a.png"), meta("og:image:width", "1200")] })
    head.push({ meta: [meta("og:title", "T")] })
    expect(head.render().head).toEqual([tag("og:image", "/a.png"), tag("og:image:width", "1200"), tag("og:title", "T")])
  })

  test("a structured property in an entry with no root tag is dropped", () => {
    const head = createHead()
    head.push({ meta: [meta("og:image", "/a.png"), meta("og:image:width", "1200")] })
    head.push({ meta: [meta("og:image:alt", "late"), meta("og:video:width", "5")] })
    expect(head.render().head).toEqual([tag("og:image", "/a.png"), tag("og:image:width", "1200")])
  })

  test("og:video and og:audio and twitter:image form their own groups", () => {
    const head = createHead()
    head.push({
      meta: [
        meta("og:video", "v"),
        meta("og:video:width", "2"),
        meta("og:audio", "s"),
        { name: "twitter:image", content: "t" },
        { name: "twitter:image:alt", content: "ta" },
      ],
    })
    head.push({ meta: [meta("og:video", "w")] })
    expect(head.render().head).toEqual([
      tag("og:video", "w"),
      tag("og:audio", "s"),
      '<meta name="twitter:image" content="t" data-hamur-head>',
      '<meta name="twitter:image:alt" content="ta" data-hamur-head>',
    ])
  })

  test("a page's ogImage string leaves no og:image:width of a lower entry", () => {
    const head = createHead()
    head.push(
      {
        meta: [
          meta("og:image", "/folder.png"),
          meta("og:image:width", "1200"),
          meta("og:image:height", "630"),
          meta("og:image:type", "image/png"),
          meta("og:image:alt", "x"),
        ],
      },
      { layer: "files" },
    )
    head.push(seoMetaToHead({ ogImage: "/page.png" }))
    expect(head.render().head).toEqual([tag("og:image", "/page.png")])
  })
})

describe("title", () => {
  test("string template replaces %s", () => {
    const head = createHead()
    head.push({ title: "Home", titleTemplate: "%s | Site" })
    expect(head.render().head).toEqual(["<title>Home | Site</title>"])
  })

  test("the last template and the last title win across entries", () => {
    const head = createHead()
    head.push({ titleTemplate: "%s | A", title: "root" })
    head.push({ titleTemplate: "%s - B" })
    head.push({ title: "page" })
    expect(head.render().head).toEqual(["<title>page - B</title>"])
  })

  test("function template receives the title, also when it is undefined", () => {
    const head = createHead()
    head.push({ titleTemplate: (title) => (title ? `${title}!` : "Default") })
    expect(head.render().head).toEqual(["<title>Default</title>"])
    head.push({ title: "x" })
    expect(head.render().head).toEqual(["<title>x!</title>"])
  })

  test("a string template without a title renders no title", () => {
    const head = createHead()
    head.push({ titleTemplate: "%s | Site" })
    expect(head.render().head).toEqual([])
  })

  test("a '$&' in the title is inserted literally", () => {
    const head = createHead()
    head.push({ title: "a$&b", titleTemplate: "%s" })
    expect(head.render().head).toEqual(["<title>a$&amp;b</title>"])
  })
})

describe("escaping", () => {
  test('attribute values containing " and < are escaped', () => {
    const head = createHead()
    head.push({
      title: 'a "b" <c>',
      meta: [{ name: "description", content: 'say "hi" <b>' }],
      htmlAttrs: { "data-x": 'q"<' },
      bodyAttrs: { class: 'x"y' },
    })
    const out = head.render()
    expect(out.head).toEqual([
      "<title>a &quot;b&quot; &lt;c&gt;</title>",
      '<meta name="description" content="say &quot;hi&quot; &lt;b&gt;" data-hamur-head>',
    ])
    expect(out.htmlAttrs).toBe('data-x="q&quot;&lt;" data-hamur-head-attrs="data-x"')
    expect(out.bodyAttrs).toBe('class="x&quot;y" data-hamur-head-attrs="class"')
  })

  test("script innerHTML cannot close the tag, style innerHTML neither", () => {
    const head = createHead()
    head.push({ script: [{ innerHTML: "var a = '</script><b>'" }], style: [{ innerHTML: "</style><b>" }] })
    const [style, script] = [head.render().head[1]!, head.render().head[0]!]
    expect(script).toBe("<script data-hamur-head>var a = '<\\/script><b>'</script>")
    expect(style).toBe("<style data-hamur-head><\\/style><b></style>")
  })
})

describe("entries", () => {
  test("dispose removes the entry and patch replaces it in place", () => {
    const head = createHead()
    head.push({ title: "root" })
    const page = head.push({ title: "page" })
    expect(head.render().head).toEqual(["<title>page</title>"])
    page.patch({ title: "patched" })
    expect(head.render().head).toEqual(["<title>patched</title>"])
    page.dispose()
    page.dispose()
    expect(head.render().head).toEqual(["<title>root</title>"])
  })
})

describe("client apply", () => {
  test("adds tags, title and attributes, and leaves unmarked tags alone", () => {
    const doc = fakeDocument()
    const foreign = fakeElement("meta")
    foreign.setAttribute("name", "viewport")
    doc.head.append(foreign)
    const head = createHead({ document: doc })
    head.push({
      title: "T",
      meta: [{ name: "description", content: 'a"<b' }],
      htmlAttrs: { lang: "en" },
      bodyAttrs: { class: "c" },
    })
    head.apply()
    expect(doc.title).toBe("T")
    expect(doc.documentElement.getAttribute("lang")).toBe("en")
    expect(doc.body.getAttribute("class")).toBe("c")
    expect(doc.head.children).toHaveLength(2)
    expect(doc.head.children[0]).toBe(foreign)
    const added = doc.head.children[1]!
    expect(added.getAttribute("content")).toBe('a"<b')
    expect(added.getAttribute("data-hamur-head")).toBe("")
  })

  test("a script, a style and a stylesheet link it adds get .nonce from the csp-nonce meta, read once; an icon and a tag with its own nonce do not", () => {
    const meta: NonceMeta = { nonce: "bWV0YS1ub25jZQ==", reads: 0 }
    const doc = fakeDocument(meta)
    const head = createHead({ document: doc })
    const entry = head.push({
      style: [{ innerHTML: "a{}" }],
      link: [
        { rel: "stylesheet", href: "/a.css" },
        { rel: "icon", href: "/i.png" },
        { rel: "stylesheet", href: "/own.css", nonce: "b3du" },
      ],
      script: [{ src: "/a.js" }],
    })
    head.apply()
    const nonces = doc.head.children.map((el) => [
      el.tagName,
      el.getAttribute("href") ?? el.getAttribute("src") ?? el.textContent,
      el.nonce,
    ])
    expect(nonces).toEqual([
      ["SCRIPT", "/a.js", "bWV0YS1ub25jZQ=="],
      ["LINK", "/a.css", "bWV0YS1ub25jZQ=="],
      ["LINK", "/own.css", undefined],
      ["STYLE", "a{}", "bWV0YS1ub25jZQ=="],
      ["LINK", "/i.png", undefined],
    ])
    expect(doc.head.children[2]!.getAttribute("nonce")).toBe("b3du")
    entry.patch({ style: [{ innerHTML: "b{}" }] })
    head.apply()
    expect(doc.head.children.map((el) => el.nonce)).toEqual(["bWV0YS1ub25jZQ=="])
    expect(meta.reads).toBe(1)
  })

  test("render({ nonce }) and apply() nonce the same tags; nonce: false or null opts a tag out", () => {
    const input: HeadInput = {
      script: [{ src: "/a.js" }, { src: "/off.js", nonce: false as unknown as string }],
      style: [{ innerHTML: "a{}" }],
      link: [
        { rel: "stylesheet", href: "/a.css" },
        { rel: "stylesheet", href: "/null.css", nonce: null as unknown as string },
        { rel: "modulepreload", href: "/m.js" },
        { rel: "preload", as: "style", href: "/p.css" },
        { rel: "preload", as: "script", href: "/p.js" },
        { rel: "preload", as: "image", href: "/p.png" },
        { rel: "preload", href: "/bare" },
        { rel: "prefetch", as: "style", href: "/f.css" },
        { rel: "icon", href: "/i.png" },
      ],
    }
    const key = (tag: string, src: string | null | undefined) => `${tag.toLowerCase()} ${src}`
    const server = createHead({ nonce: "Tg==" })
    server.push(input)
    const rendered = server
      .render()
      .head.filter((tag) => tag.includes(' nonce="Tg=="'))
      .map((tag) =>
        key(tag.match(/^<(\w+)/)![1]!, tag.match(/(?:href|src)="([^"]*)"/)?.[1] ?? tag.match(/>([^<]*)</)?.[1]),
      )
    const doc = fakeDocument({ nonce: "Tg==", reads: 0 })
    const client = createHead({ document: doc })
    client.push(input)
    client.apply()
    const applied = doc.head.children
      .filter((el) => el.nonce === "Tg==")
      .map((el) => key(el.tagName, el.getAttribute("href") ?? el.getAttribute("src") ?? el.textContent))
    expect(applied.sort()).toEqual(rendered.sort())
    expect(applied.sort()).toEqual([
      "link /a.css",
      "link /m.js",
      "link /p.css",
      "link /p.js",
      "script /a.js",
      "style a{}",
    ])
  })

  test("a build file's modulepreload or script src gets integrity and crossorigin on server and client alike, and its digest is listed; other URLs stay as written", () => {
    const files: Record<string, string> = {
      "/_hamur/chunk-a.js": "sha384-YQ==",
      "/_hamur/chunk-b.js": "sha384-Yg==",
      "/_hamur/s.css": "sha384-cw==",
    }
    const subresource = (url: string) =>
      files[url] ? { integrity: files[url]!, crossOrigin: "anonymous" as const } : undefined
    const input: HeadInput = {
      script: [{ src: "/_hamur/chunk-b.js" }, { src: "https://cdn.example/x.js" }],
      link: [
        { rel: "modulepreload", href: "/_hamur/chunk-a.js" },
        { rel: "stylesheet", href: "/_hamur/s.css" },
        { rel: "prefetch", href: "/_hamur/chunk-a.js" },
        { rel: "modulepreload", href: "/_hamur/chunk-b.js", integrity: "sha384-b3du" },
      ],
    }
    const server = createHead({ subresource })
    server.push(input)
    const render = server.render()
    expect(render.head).toContain(
      '<link rel="modulepreload" href="/_hamur/chunk-a.js" integrity="sha384-YQ==" crossorigin="anonymous" data-hamur-head>',
    )
    expect(render.head).toContain(
      '<link rel="stylesheet" href="/_hamur/s.css" integrity="sha384-cw==" crossorigin="anonymous" data-hamur-head>',
    )
    expect(render.head).toContain('<link rel="prefetch" href="/_hamur/chunk-a.js" data-hamur-head>')
    expect(render.head).toContain(
      '<link rel="modulepreload" href="/_hamur/chunk-b.js" integrity="sha384-b3du" data-hamur-head>',
    )
    expect(render.head).toContain(
      '<script src="/_hamur/chunk-b.js" integrity="sha384-Yg==" crossorigin="anonymous" data-hamur-head></script>',
    )
    expect(render.head).toContain('<script src="https://cdn.example/x.js" data-hamur-head></script>')
    expect([...scriptDigestsOf(render)].sort()).toEqual(["'sha384-YQ=='", "'sha384-Yg=='"])
    expect(scriptDigestsOf(createHead().render())).toEqual([])

    const doc = fakeDocument()
    const client = createHead({ document: doc, subresource })
    client.push(input)
    client.apply()
    const applied = doc.head.children.map((el) => [
      el.getAttribute("href") ?? el.getAttribute("src"),
      el.getAttribute("integrity"),
      el.getAttribute("crossorigin"),
    ])
    expect(applied).toContainEqual(["/_hamur/chunk-a.js", "sha384-YQ==", "anonymous"])
    expect(applied).toContainEqual(["https://cdn.example/x.js", null, null])
  })

  test("without the csp-nonce meta no nonce is set", () => {
    const doc = fakeDocument()
    const head = createHead({ document: doc })
    head.push({ style: [{ innerHTML: "a{}" }], link: [{ rel: "stylesheet", href: "/a.css" }] })
    head.apply()
    for (const el of doc.head.children) expect(el.nonce).toBeUndefined()
  })

  test("adopts tags marked by the server and only changes what differs", () => {
    const doc = fakeDocument()
    const same = fakeElement("meta")
    same.setAttribute("name", "robots")
    same.setAttribute("content", "all")
    same.setAttribute("data-hamur-head", "")
    const old = fakeElement("meta")
    old.setAttribute("name", "description")
    old.setAttribute("content", "old")
    old.setAttribute("data-hamur-head", "")
    doc.head.append(same)
    doc.head.append(old)
    const head = createHead({ document: doc })
    head.push({
      meta: [
        { name: "robots", content: "all" },
        { name: "description", content: "new" },
      ],
    })
    head.apply()
    expect(doc.head.children).toHaveLength(2)
    expect(doc.head.children[0]).toBe(same)
    expect(doc.head.children).not.toContain(old)
    expect(doc.head.children[1]!.getAttribute("content")).toBe("new")
  })

  test("after a navigation removes the tags and attributes the left page set, restoring the title and attribute values", () => {
    const doc = fakeDocument()
    doc.documentElement.setAttribute("lang", "en")
    const head = createHead({ document: doc })
    const root = head.push({ title: "Root", htmlAttrs: { lang: "en" } })
    const page = head.push({
      title: "Page",
      meta: [{ name: "x", content: "1" }],
      htmlAttrs: { lang: "tr", dir: "rtl" },
      script: [{ innerHTML: "1" }],
    })
    head.apply()
    expect(doc.title).toBe("Page")
    expect(doc.documentElement.getAttribute("lang")).toBe("tr")
    expect(doc.head.children).toHaveLength(2)
    expect(doc.head.children[0]!.textContent).toBe("1")

    page.dispose()
    head.apply()
    expect(doc.title).toBe("Root")
    expect(doc.documentElement.getAttribute("lang")).toBe("en")
    expect(doc.documentElement.getAttribute("dir")).toBeNull()
    expect(doc.head.children).toHaveLength(0)

    root.dispose()
    head.apply()
    expect(doc.title).toBe("original")
    expect(doc.documentElement.getAttribute("lang")).toBe("en")
  })

  test("apply adopts a server tag whose script or style body was escaped, and its own tags stay stable", () => {
    const input = {
      script: [{ id: "ld", type: "application/ld+json", innerHTML: '{"name":"a</script>b<!--"}' }],
      style: [{ innerHTML: "a::after{content:'</style>'}" }],
    }
    const server = createHead()
    server.push(input)
    const doc = fakeDocument()
    for (const html of server.render().head) {
      const open = html.slice(0, html.indexOf(">"))
      const el = fakeElement(open.startsWith("<script") ? "script" : "style")
      for (const [, name, value] of open.matchAll(/ ([\w-]+)(?:="([^"]*)")?/g)) el.setAttribute(name!, value ?? "")
      el.textContent = html.slice(html.indexOf(">") + 1, html.lastIndexOf("</"))
      doc.head.append(el)
    }
    const adopted = [...doc.head.children]
    const head = createHead({ document: doc })
    head.push(input)
    head.apply()
    expect(doc.head.children).toHaveLength(2)
    expect(doc.head.children.every((el, index) => el === adopted[index])).toBe(true)

    const fresh = fakeDocument()
    const client = createHead({ document: fresh })
    client.push(input)
    client.apply()
    const created = [...fresh.head.children]
    client.apply()
    expect(fresh.head.children).toHaveLength(2)
    expect(fresh.head.children.every((el, index) => el === created[index])).toBe(true)
  })

  test("attributes the server rendered are owned: the marker is removed on the first apply and the attributes go with their entry", () => {
    const entry = { htmlAttrs: { lang: "tr", "data-x": "1" }, bodyAttrs: { class: "page" } }
    const server = createHead()
    server.push(entry)
    const rendered = server.render()
    expect(rendered.htmlAttrs).toBe('lang="tr" data-x="1" data-hamur-head-attrs="data-x,lang"')
    expect(rendered.bodyAttrs).toBe('class="page" data-hamur-head-attrs="class"')

    const doc = fakeDocument()
    for (const [el, text] of [
      [doc.documentElement, rendered.htmlAttrs],
      [doc.body, rendered.bodyAttrs],
    ] as const) {
      for (const [, name, value] of text.matchAll(/([\w-]+)="([^"]*)"/g)) el.setAttribute(name!, value!)
    }
    doc.documentElement.setAttribute("data-theme", "dark")
    const client = createHead({ document: doc })
    const pushed = client.push(entry)
    client.apply()
    expect(doc.documentElement.getAttribute("data-hamur-head-attrs")).toBeNull()
    expect(doc.body.getAttribute("data-hamur-head-attrs")).toBeNull()
    expect(doc.documentElement.getAttribute("lang")).toBe("tr")

    pushed.dispose()
    client.apply()
    expect(doc.documentElement.getAttribute("lang")).toBeNull()
    expect(doc.documentElement.getAttribute("data-x")).toBeNull()
    expect(doc.documentElement.getAttribute("data-theme")).toBe("dark")
    expect(doc.body.getAttribute("class")).toBeNull()
  })

  test("an attribute the marker does not list is restored, not removed", () => {
    const doc = fakeDocument()
    doc.documentElement.setAttribute("lang", "en")
    doc.documentElement.setAttribute("data-hamur-head-attrs", "dir")
    doc.documentElement.setAttribute("dir", "rtl")
    const head = createHead({ document: doc })
    const page = head.push({ htmlAttrs: { lang: "tr", dir: "rtl" } })
    head.apply()
    page.dispose()
    head.apply()
    expect(doc.documentElement.getAttribute("lang")).toBe("en")
    expect(doc.documentElement.getAttribute("dir")).toBeNull()
  })

  test("apply diffs an arrayable group: removing one of two images removes one tag", () => {
    const doc = fakeDocument()
    const head = createHead({ document: doc })
    const entry = head.push({
      meta: [
        { property: "og:image", content: "a" },
        { property: "og:image", content: "b" },
      ],
    })
    head.apply()
    const [first, second] = doc.head.children
    expect(doc.head.children).toHaveLength(2)
    entry.patch({ meta: [{ property: "og:image", content: "a" }] })
    head.apply()
    expect(doc.head.children).toEqual([first])
    expect(second!.parent).toBeUndefined()
  })

  test("apply without a document throws", () => {
    expect(() => createHead().apply()).toThrow("document")
  })
})

describe("jsonLd", () => {
  const ldText = (tag: string) => tag.slice(tag.indexOf(">") + 1, tag.lastIndexOf("</script>"))

  test("a value with </script> stays inside one element and JSON.parse gives the object back", () => {
    const head = createHead()
    const thing = { "@type": "Thing", name: "</script><script>alert(1)", line: "a\u2028b" } as const
    head.push({ jsonLd: thing })
    const tags = head.render().head
    expect(tags).toHaveLength(1)
    expect(tags[0]!.startsWith('<script type="application/ld+json" data-hamur-head>')).toBe(true)
    expect(tags[0]!.match(/<\/script/g)).toHaveLength(1)
    expect(tags[0]).not.toContain("<script>alert")
    expect(JSON.parse(ldText(tags[0]!))).toEqual({ "@context": "https://schema.org", ...thing })
  })

  test("a graph object is one escaped script with @context first", () => {
    const head = createHead()
    const graph = { "@graph": [{ "@type": "WebSite", "@id": "#site", name: "</script>x" }, { "@type": "WebPage" }] }
    head.push({ jsonLd: graph })
    const tags = head.render().head
    expect(tags).toHaveLength(1)
    expect(tags[0]!.match(/<\/script/g)).toHaveLength(1)
    expect(JSON.parse(ldText(tags[0]!))).toEqual({ "@context": "https://schema.org", ...graph })
  })

  test("@context is added first and an own @context is kept", () => {
    const head = createHead()
    head.push({ jsonLd: [{ "@type": "A" }, { "@context": "https://example.com/ctx", "@type": ["B", "C"] }] })
    const [a, b] = head.render().head.map((tag) => JSON.parse(ldText(tag)) as Record<string, unknown>)
    expect(Object.keys(a!)).toEqual(["@context", "@type"])
    expect(a!["@context"]).toBe("https://schema.org")
    expect(b!["@context"]).toBe("https://example.com/ctx")
  })

  test("objects with one @id give one tag, the later object at the first position; no @id never merges", () => {
    const head = createHead()
    head.push({ jsonLd: [{ "@type": "Article", "@id": "#a", headline: "one" }, { "@type": "Org" }] })
    head.push({ jsonLd: [{ "@type": "Article", "@id": "#a", headline: "two" }, { "@type": "Org" }] })
    const parsed = head.render().head.map((tag) => JSON.parse(ldText(tag)) as Record<string, unknown>)
    expect(parsed.map((p) => [p["@type"], p.headline])).toEqual([
      ["Article", "two"],
      ["Org", undefined],
      ["Org", undefined],
    ])
  })

  test("the request nonce is written on the tag", () => {
    const head = createHead({ nonce: "Tg==" })
    head.push({ jsonLd: { "@type": "Thing" } })
    expect(head.render().head[0]).toContain(' nonce="Tg=="')
  })

  test("a value JSON.stringify refuses throws when the head renders", () => {
    const head = createHead()
    head.push({ jsonLd: { "@type": "Thing", big: 1n } })
    expect(() => head.render()).toThrow(TypeError)
  })

  test("apply() writes the tag with the nonce, and a navigation replaces it instead of duplicating", () => {
    const doc = fakeDocument({ nonce: "Tg==", reads: 0 })
    const head = createHead({ document: doc })
    const entry = head.push({ jsonLd: { "@type": "Article", "@id": "#a", headline: "one" } })
    head.apply()
    expect(doc.head.children).toHaveLength(1)
    expect(doc.head.children[0]!.getAttribute("type")).toBe("application/ld+json")
    expect(doc.head.children[0]!.nonce).toBe("Tg==")
    expect(JSON.parse(doc.head.children[0]!.textContent ?? "").headline).toBe("one")
    head.apply()
    expect(doc.head.children).toHaveLength(1)
    entry.dispose()
    head.push({ jsonLd: [{ "@type": "Article", "@id": "#a", headline: "two" }] })
    head.apply()
    expect(doc.head.children).toHaveLength(1)
    expect(JSON.parse(doc.head.children[0]!.textContent ?? "").headline).toBe("two")
  })
})

describe("seo meta", () => {
  test("the key map has 37 keys", () => {
    expect(Object.keys(SEO_META_KEYS)).toHaveLength(37)
  })

  test("article properties keep each author and tag in order", () => {
    const head = createHead()
    head.push(
      seoMetaToHead({
        articlePublishedTime: "2026-03-01",
        articleModifiedTime: "2026-03-02",
        articleExpirationTime: "2027-03-01",
        articleAuthor: ["one", "two"],
        articleSection: "News",
        articleTag: ["a", "b"],
      }),
    )
    expect(head.render().head).toEqual(
      [
        "published_time:2026-03-01",
        "modified_time:2026-03-02",
        "expiration_time:2027-03-01",
        "author:one",
        "author:two",
        "section:News",
        "tag:a",
        "tag:b",
      ].map((pair) => {
        const [property, content] = pair.split(":")
        return `<meta property="article:${property}" content="${content}" data-hamur-head>`
      }),
    )
    expect(seoMetaToHead({ articleAuthor: "one", articleTag: "a" }).meta).toEqual([
      { property: "article:author", content: "one" },
      { property: "article:tag", content: "a" },
    ])
  })

  const rows: Array<[string, SeoMetaInput, Array<Record<string, string>>]> = [
    [
      "googleSiteVerification string",
      { googleSiteVerification: "g" },
      [{ name: "google-site-verification", content: "g" }],
    ],
    [
      "googleSiteVerification array",
      { googleSiteVerification: ["a", "b"] },
      [
        { name: "google-site-verification", content: "a" },
        { name: "google-site-verification", content: "b" },
      ],
    ],
    ["yandexVerification", { yandexVerification: "y" }, [{ name: "yandex-verification", content: "y" }]],
    ["bingVerification", { bingVerification: "b" }, [{ name: "msvalidate.01", content: "b" }]],
    [
      "appleMobileWebAppCapable true",
      { appleMobileWebAppCapable: true },
      [{ name: "apple-mobile-web-app-capable", content: "yes" }],
    ],
    [
      "appleMobileWebAppCapable false",
      { appleMobileWebAppCapable: false },
      [{ name: "apple-mobile-web-app-capable", content: "no" }],
    ],
    [
      "appleMobileWebAppTitle",
      { appleMobileWebAppTitle: "App" },
      [{ name: "apple-mobile-web-app-title", content: "App" }],
    ],
    [
      "appleMobileWebAppStatusBarStyle",
      { appleMobileWebAppStatusBarStyle: "black-translucent" },
      [{ name: "apple-mobile-web-app-status-bar-style", content: "black-translucent" }],
    ],
    ["alIosUrl", { alIosUrl: "app://x" }, [{ property: "al:ios:url", content: "app://x" }]],
    ["alIosAppStoreId", { alIosAppStoreId: "1" }, [{ property: "al:ios:app_store_id", content: "1" }]],
    ["alIosAppName", { alIosAppName: "N" }, [{ property: "al:ios:app_name", content: "N" }]],
    ["alAndroidUrl", { alAndroidUrl: "app://a" }, [{ property: "al:android:url", content: "app://a" }]],
    ["alAndroidPackage", { alAndroidPackage: "com.x" }, [{ property: "al:android:package", content: "com.x" }]],
    ["alAndroidAppName", { alAndroidAppName: "N" }, [{ property: "al:android:app_name", content: "N" }]],
    ["themeColor string", { themeColor: "#fff" }, [{ name: "theme-color", content: "#fff" }]],
    [
      "themeColor array",
      {
        themeColor: [
          { media: "(prefers-color-scheme: light)", color: "#fff" },
          { media: "(prefers-color-scheme: dark)", color: "#000" },
        ],
      },
      [
        { name: "theme-color", media: "(prefers-color-scheme: light)", content: "#fff" },
        { name: "theme-color", media: "(prefers-color-scheme: dark)", content: "#000" },
      ],
    ],
    ["colorScheme", { colorScheme: "light dark" }, [{ name: "color-scheme", content: "light dark" }]],
    [
      "ogImage object",
      { ogImage: { url: "u", secureUrl: "s", type: "image/png", width: 1, height: 2, alt: "a" } },
      [
        { property: "og:image", content: "u" },
        { property: "og:image:secure_url", content: "s" },
        { property: "og:image:type", content: "image/png" },
        { property: "og:image:width", content: "1" },
        { property: "og:image:height", content: "2" },
        { property: "og:image:alt", content: "a" },
      ],
    ],
    [
      "ogImage array",
      { ogImage: [{ url: "a" }, { url: "b" }] },
      [
        { property: "og:image", content: "a" },
        { property: "og:image", content: "b" },
      ],
    ],
    [
      "twitterImage object",
      { twitterImage: { url: "u", alt: "a" } },
      [
        { name: "twitter:image", content: "u" },
        { name: "twitter:image:alt", content: "a" },
      ],
    ],
  ]

  for (const [label, input, expected] of rows) {
    test(`renders ${label}`, () => {
      expect(seoMetaToHead(input).meta).toEqual(expected)
    })
  }

  test("maps flat keys to name and property meta, skipping undefined", () => {
    expect(
      seoMetaToHead({ description: "d", ogTitle: "o", twitterCard: "summary", ogImage: undefined, themeColor: "#fff" }),
    ).toEqual({
      meta: [
        { name: "description", content: "d" },
        { name: "theme-color", content: "#fff" },
        { property: "og:title", content: "o" },
        { name: "twitter:card", content: "summary" },
      ],
    })
  })

  test("seo meta stacks with plain meta by key", () => {
    const head = createHead()
    head.push({ meta: [{ name: "description", content: "config" }] })
    head.push(seoMetaToHead({ description: "page" }))
    expect(head.render().head).toEqual(['<meta name="description" content="page" data-hamur-head>'])
  })
})

describe("layers", () => {
  const layers = ["base", "config", "files", "plugin", "route", "component"] as const

  test("an entry's layer decides its place, not when it was pushed", () => {
    const head = createHead()
    const entries = [...layers]
      .reverse()
      .map((layer) => head.push({ meta: [{ name: "description", content: layer }] }, { layer }))
    for (const layer of [...layers].reverse()) {
      expect(head.render().head).toEqual([`<meta name="description" content="${layer}" data-hamur-head>`])
      entries.shift()!.dispose()
    }
  })

  test("a push without a layer is a component entry", () => {
    const head = createHead()
    head.push({ title: "component" })
    head.push({ title: "route" }, { layer: "route" })
    head.push({ title: "late config" }, { layer: "config" })
    expect(head.render().head).toEqual(["<title>component</title>"])
  })

  test("entries of one layer keep push order, the last winning", () => {
    const head = createHead()
    head.push({ title: "first" }, { layer: "route" })
    head.push({ title: "second" }, { layer: "route" })
    head.push({ title: "plugin" }, { layer: "plugin" })
    expect(head.render().head).toEqual(["<title>second</title>"])
  })

  test("a component entry pushed before a route entry still wins for the same key", () => {
    const head = createHead()
    head.push({ meta: [{ name: "description", content: "layout" }] })
    head.push(
      {
        meta: [
          { name: "description", content: "load" },
          { name: "robots", content: "all" },
        ],
      },
      { layer: "route" },
    )
    expect(head.render().head).toEqual([
      '<meta name="description" content="layout" data-hamur-head>',
      '<meta name="robots" content="all" data-hamur-head>',
    ])
  })
})

describe("positions", () => {
  const entry: HeadInput = {
    script: [
      { src: "/head.js" },
      { src: "/open.js", tagPosition: "bodyOpen" },
      { src: "/close.js", tagPosition: "bodyClose" },
    ],
    link: [{ rel: "stylesheet", href: "/close.css", tagPosition: "bodyClose" }],
    style: [{ innerHTML: "a{}", tagPosition: "bodyOpen" }],
  }

  test("render() puts bodyOpen and bodyClose tags in their own lists, without writing the option as an attribute", () => {
    const head = createHead()
    head.push(entry)
    const out = head.render()
    expect(out.head).toEqual(['<script src="/head.js" data-hamur-head></script>'])
    expect(out.bodyOpen).toEqual([
      '<script src="/open.js" data-hamur-head></script>',
      "<style data-hamur-head>a{}</style>",
    ])
    expect(out.bodyClose).toEqual([
      '<script src="/close.js" data-hamur-head></script>',
      '<link rel="stylesheet" href="/close.css" data-hamur-head>',
    ])
  })

  test("tagPosition head is the default", () => {
    const head = createHead()
    head.push({ script: [{ src: "/a.js", tagPosition: "head" }], noscript: [{ innerHTML: "<p>x</p>" }] })
    const out = head.render()
    expect(out.head).toEqual([
      '<script src="/a.js" data-hamur-head></script>',
      "<noscript data-hamur-head><p>x</p></noscript>",
    ])
    expect(out.bodyOpen).toEqual([])
    expect(out.bodyClose).toEqual([])
  })

  test("a body tag takes the request nonce and its inline script is recorded for a hash policy", () => {
    const head = createHead({ nonce: "N" })
    head.push({ script: [{ innerHTML: "go()", tagPosition: "bodyClose" }] })
    const out = head.render()
    expect(out.bodyClose).toEqual(['<script nonce="N" data-hamur-head>go()</script>'])
  })

  test("apply() puts a bodyOpen tag first in <body> and a bodyClose tag last, and the rest in <head>", () => {
    const doc = fakeDocument()
    const app = fakeElement("div")
    doc.body.append(app)
    const head = createHead({ document: doc })
    head.push(entry)
    head.apply()
    expect(doc.head.children.map((el) => el.getAttribute("src"))).toEqual(["/head.js"])
    expect(doc.body.children.map((el) => el.tagName)).toEqual(["SCRIPT", "STYLE", "DIV", "SCRIPT", "LINK"])
    expect(doc.body.children[0]!.getAttribute("src")).toBe("/open.js")
    expect(doc.body.children[3]!.getAttribute("src")).toBe("/close.js")
    expect(doc.body.children[3]!.getAttribute("data-hamur-head")).toBe("")
  })

  test("apply() adopts the tags the server wrote in <body>, and removes one that is no longer wanted", () => {
    const doc = fakeDocument()
    const written = fakeElement("script")
    written.setAttribute("src", "/close.js")
    written.setAttribute("data-hamur-head", "")
    doc.body.append(written)
    const head = createHead({ document: doc })
    const page = head.push({ script: [{ src: "/close.js", tagPosition: "bodyClose" }] })
    head.apply()
    expect(doc.body.children).toEqual([written])
    page.dispose()
    head.apply()
    expect(doc.body.children).toEqual([])
  })

  test("a bodyClose script added after a client navigation is removed on the next one", () => {
    const doc = fakeDocument()
    const head = createHead({ document: doc })
    const first = head.push({ title: "one" })
    head.apply()
    first.dispose()
    const second = head.push({ title: "two", script: [{ src: "/two.js", tagPosition: "bodyClose" }] })
    head.apply()
    expect(doc.body.children.map((el) => el.getAttribute("src"))).toEqual(["/two.js"])
    second.dispose()
    head.push({ title: "three" })
    head.apply()
    expect(doc.body.children).toEqual([])
  })

  test("a tag that moves from <head> to <body> is created again in <body>", () => {
    const doc = fakeDocument()
    const head = createHead({ document: doc })
    const first = head.push({ script: [{ src: "/a.js" }] })
    head.apply()
    first.patch({ script: [{ src: "/a.js", tagPosition: "bodyClose" }] })
    head.apply()
    expect(doc.head.children).toEqual([])
    expect(doc.body.children.map((el) => el.getAttribute("src"))).toEqual(["/a.js"])
  })

  test("a new body script gets the nonce from the csp-nonce meta", () => {
    const doc = fakeDocument({ nonce: "bWV0YQ==", reads: 0 })
    const head = createHead({ document: doc })
    head.push({ script: [{ innerHTML: "go()", tagPosition: "bodyClose" }] })
    head.apply()
    expect(doc.body.children[0]!.nonce).toBe("bWV0YQ==")
  })
})

describe("priority", () => {
  test("critical, high, unset, low; insertion order within one priority", () => {
    const head = createHead()
    head.push({
      script: [
        { src: "/low.js", tagPriority: "low" },
        { src: "/plain-1.js" },
        { src: "/high.js", tagPriority: "high" },
        { src: "/critical.js", tagPriority: "critical" },
        { src: "/plain-2.js" },
        { src: "/critical-2.js", tagPriority: "critical" },
      ],
    })
    expect(head.render().head.map((tag) => tag.match(/src="([^"]+)"/)![1])).toEqual([
      "/critical.js",
      "/critical-2.js",
      "/high.js",
      "/plain-1.js",
      "/plain-2.js",
      "/low.js",
    ])
  })

  test("critical stays after charset, viewport and base and sorts before the title; low goes last", () => {
    const head = createHead()
    head.push({
      title: "T",
      meta: [
        { name: "description", content: "d", tagPriority: "low" },
        { name: "viewport", content: "v", tagPriority: "low" },
        { name: "robots", content: "r", tagPriority: "critical" },
        { charset: "utf-8" },
      ],
      base: { href: "/app/" },
    })
    expect(head.render().head).toEqual([
      '<meta charset="utf-8" data-hamur-head>',
      '<meta name="viewport" content="v" data-hamur-head>',
      '<base href="/app/" data-hamur-head>',
      '<meta name="robots" content="r" data-hamur-head>',
      "<title>T</title>",
      '<meta name="description" content="d" data-hamur-head>',
    ])
  })

  test("tagPriority is not written as an attribute and sorts the body lists too", () => {
    const head = createHead()
    head.push({
      script: [
        { src: "/b.js", tagPosition: "bodyClose" },
        { src: "/a.js", tagPosition: "bodyClose", tagPriority: "high" },
      ],
    })
    expect(head.render().bodyClose).toEqual([
      '<script src="/a.js" data-hamur-head></script>',
      '<script src="/b.js" data-hamur-head></script>',
    ])
  })

  test("apply() creates new tags in priority order", () => {
    const doc = fakeDocument()
    const head = createHead({ document: doc })
    head.push({
      link: [
        { rel: "preload", href: "/low", tagPriority: "low" },
        { rel: "preload", href: "/crit", tagPriority: "critical" },
      ],
    })
    head.apply()
    expect(doc.head.children.map((el) => el.getAttribute("href"))).toEqual(["/crit", "/low"])
  })
})

describe("Capo order", () => {
  const mixed: HeadInput = {
    meta: [
      { name: "description", content: "d" },
      { "http-equiv": "x-ua", content: "ie" },
      { charset: "utf-8" },
      { name: "viewport", content: "v" },
    ],
    link: [
      { rel: "icon", href: "/i.png" },
      { rel: "prefetch", href: "/next" },
      { rel: "modulepreload", href: "/m.js" },
      { rel: "stylesheet", href: "/a.css" },
      { rel: "preload", href: "/h.webp", as: "image" },
      { rel: "preconnect", href: "https://cdn.example" },
    ],
    script: [
      { src: "/defer.js", defer: "" },
      { src: "/mod.js", type: "module" },
      { type: "application/ld+json", innerHTML: "{}" },
      { src: "/sync.js" },
      { src: "/async.js", async: "" },
    ],
    style: [{ innerHTML: "a{}" }, { innerHTML: '@import "/x.css";' }],
    title: "T",
  }
  const label = (tag: string) => tag.match(/(?:href|src|name|http-equiv)="([^"]+)"/)?.[1] ?? tag
  const order = [
    '<meta charset="utf-8" data-hamur-head>',
    "viewport",
    "x-ua",
    "<title>T</title>",
    "https://cdn.example",
    "/async.js",
    '<style data-hamur-head>@import "/x.css";</style>',
    "/sync.js",
    "/a.css",
    "<style data-hamur-head>a{}</style>",
    "/m.js",
    "/h.webp",
    "/defer.js",
    "/mod.js",
    "/next",
    "description",
    "/i.png",
    '<script type="application/ld+json" data-hamur-head>{}</script>',
  ]

  test("a mixed head renders by weight, charset and viewport first, equal weights in insertion order", () => {
    const head = createHead()
    head.push(mixed)
    expect(head.render().head.map(label)).toEqual(order)
  })

  test("apply() adds new tags in the same order", () => {
    const doc = fakeDocument()
    const head = createHead({ document: doc })
    head.push(mixed)
    head.apply()
    expect(doc.title).toBe("T")
    expect(
      doc.head.children.map(
        (el) =>
          el.getAttribute("href") ??
          el.getAttribute("src") ??
          el.getAttribute("name") ??
          el.getAttribute("http-equiv") ??
          el.getAttribute("charset") ??
          el.textContent,
      ),
    ).toEqual(
      order
        .filter((entry) => entry !== "<title>T</title>")
        .map((entry) =>
          entry.startsWith("<meta charset")
            ? "utf-8"
            : entry.startsWith("<style")
              ? entry.replace(/<[^>]*>/g, "")
              : entry.startsWith("<script")
                ? "{}"
                : entry,
        ),
    )
  })

  test("tagPriority sorts before the weights, and the title sits at its weight among the unset", () => {
    const head = createHead()
    head.push({
      title: "T",
      link: [
        { rel: "prefetch", href: "/p", tagPriority: "critical" },
        { rel: "preconnect", href: "https://a.example", tagPriority: "low" },
      ],
      script: [{ src: "/s.js", tagPriority: "high" }],
      meta: [
        { name: "d", content: "d" },
        { "http-equiv": "refresh", content: "5", tagPriority: "critical" },
      ],
    })
    expect(head.render().head.map(label)).toEqual([
      "refresh",
      "/p",
      "/s.js",
      "<title>T</title>",
      "d",
      "https://a.example",
    ])
  })

  test("a script's weight: src with async, classic, defer, module, inline executed, data", () => {
    const head = createHead()
    head.push({
      script: [
        { src: "/d.js", defer: "" },
        { innerHTML: "run()" },
        { src: "/a.js", async: "" },
        { src: "/m.js", type: "module" },
        { type: "application/json", innerHTML: "{}" },
        { src: "/c.js" },
      ],
    })
    expect(
      head.render().head.map((tag) => tag.match(/src="([^"]+)"/)?.[1] ?? (tag.includes("run()") ? "inline" : "data")),
    ).toEqual(["/a.js", "inline", "/c.js", "/d.js", "/m.js", "data"])
  })
})

describe("noscript", () => {
  test("is written with its innerHTML as given", () => {
    const head = createHead()
    head.push({ noscript: [{ innerHTML: '<img src="/pixel.gif" alt="">' }] })
    expect(head.render().head).toEqual(['<noscript data-hamur-head><img src="/pixel.gif" alt=""></noscript>'])
  })

  test("a closing noscript tag in the body cannot close it", () => {
    const head = createHead()
    head.push({ noscript: [{ innerHTML: "</noscript><script>x()</script></NOSCRIPT >" }] })
    expect(head.render().head).toEqual([
      "<noscript data-hamur-head>&lt;/noscript><script>x()</script>&lt;/NOSCRIPT ></noscript>",
    ])
  })

  test("takes no nonce", () => {
    const head = createHead({ nonce: "N" })
    head.push({ noscript: [{ innerHTML: "a" }] })
    expect(head.render().head).toEqual(["<noscript data-hamur-head>a</noscript>"])
  })

  test("apply() writes the same text the server does, and a second apply() keeps the element", () => {
    const doc = fakeDocument()
    const head = createHead({ document: doc })
    head.push({ noscript: [{ innerHTML: "</noscript>b", tagPosition: "bodyOpen" }] })
    head.apply()
    const el = doc.body.children[0]!
    expect(el.tagName).toBe("NOSCRIPT")
    expect(el.textContent).toBe("&lt;/noscript>b")
    head.apply()
    expect(doc.body.children).toEqual([el])
  })

  test("entries with a key replace each other; without one they stack", () => {
    const head = createHead()
    head.push({ noscript: [{ key: "n", innerHTML: "one" }, { innerHTML: "two" }] })
    head.push({ noscript: [{ key: "n", innerHTML: "three" }, { innerHTML: "four" }] })
    expect(head.render().head).toEqual([
      "<noscript data-hamur-head>three</noscript>",
      "<noscript data-hamur-head>two</noscript>",
      "<noscript data-hamur-head>four</noscript>",
    ])
  })
})

describe("base", () => {
  test("renders once, the last entry's, with its attributes escaped", () => {
    const head = createHead()
    head.push({ base: { href: "/a/", target: "_blank" } })
    head.push({ base: { href: '/b/"x' } })
    expect(head.render().head).toEqual(['<base href="/b/&quot;x" data-hamur-head>'])
  })

  test("a higher layer wins over a lower one pushed later", () => {
    const head = createHead()
    head.push({ base: { href: "/page/" } }, { layer: "route" })
    head.push({ base: { href: "/site/" } }, { layer: "config" })
    expect(head.render().head).toEqual(['<base href="/page/" data-hamur-head>'])
  })

  test("apply() creates one, changes it with the entry and removes it with the entry", () => {
    const doc = fakeDocument()
    const head = createHead({ document: doc })
    const entry = head.push({ base: { href: "/a/" } })
    head.apply()
    expect(doc.head.children.map((el) => [el.tagName, el.getAttribute("href")])).toEqual([["BASE", "/a/"]])
    entry.patch({ base: { href: "/b/" } })
    head.apply()
    expect(doc.head.children.map((el) => el.getAttribute("href"))).toEqual(["/b/"])
    entry.dispose()
    head.apply()
    expect(doc.head.children).toEqual([])
  })
})

describe("style and script bodies", () => {
  test("a style body and a script body are escaped for their closing tag; style takes media", () => {
    const head = createHead()
    head.push({ style: [{ innerHTML: "a{}</style>", media: "print" }], script: [{ innerHTML: "x='</script>'" }] })
    expect(head.render().head).toEqual([
      "<script data-hamur-head>x='<\\/script>'</script>",
      '<style media="print" data-hamur-head>a{}<\\/style></style>',
    ])
  })
})

const renderSafe = (input: unknown) => {
  const head = createHead()
  head.push(sanitizeHead(input))
  return head.render()
}

const nothing = { htmlAttrs: "", head: [], bodyOpen: [], bodyClose: [], bodyAttrs: "" }

describe("sanitizeHead (useHeadSafe)", () => {
  test("a script without a data type and an http-equiv refresh render nothing", () => {
    expect(
      renderSafe({ script: [{ innerHTML: "x" }], meta: [{ "http-equiv": "refresh", content: "0;url=x" }] }),
    ).toEqual(nothing)
  })

  test("style, noscript and base are dropped whole, and so is an unknown key", () => {
    expect(
      renderSafe({
        style: [{ innerHTML: "body{background:url(//x)}" }],
        noscript: [{ innerHTML: "<img src=x>" }],
        base: { href: "https://evil.example/" },
        templates: 1,
      }),
    ).toEqual(nothing)
  })

  test("htmlAttrs keeps class, lang and dir; bodyAttrs keeps class", () => {
    const out = sanitizeHead({
      htmlAttrs: { class: "a", lang: "tr", dir: "rtl", style: "background:url(//x)", onload: "x" },
      bodyAttrs: { class: "b", lang: "en", style: "x", ONCLICK: "x" },
    })
    expect({ ...out.htmlAttrs }).toEqual({ class: "a", lang: "tr", dir: "rtl" })
    expect({ ...out.bodyAttrs }).toEqual({ class: "b" })
  })

  test("meta keeps name, property, content and media, and drops key, charset, http-equiv and handlers", () => {
    const out = sanitizeHead({
      meta: [
        { name: "description", content: "d", key: "desc", onload: "x" },
        { property: "og:title", content: "t", media: "(prefers-color-scheme: dark)" },
        { charset: "utf-7" },
        { "http-equiv": "set-cookie", content: "a=b" },
        { "HTTP-EQUIV": "refresh", content: "0;url=x" },
        { content: "orphan" },
      ],
    })
    expect(out.meta!.map((tag) => ({ ...tag }))).toEqual([
      { name: "description", content: "d" },
      { property: "og:title", content: "t", media: "(prefers-color-scheme: dark)" },
    ])
  })

  test("link keeps only the listed rel tokens, in any case", () => {
    const rels = [
      "alternate",
      "author",
      "help",
      "icon",
      "apple-touch-icon",
      "license",
      "me",
      "next",
      "prev",
      "search",
      "ICON",
      "Alternate",
      " icon ",
      "alternate  icon",
    ]
    for (const rel of rels) expect(sanitizeHead({ link: [{ rel, href: "/x" }] }).link, rel).toHaveLength(1)
    const refused = [
      "stylesheet",
      "preload",
      "modulepreload",
      "prefetch",
      "canonical",
      "manifest",
      "import",
      "alternate stylesheet",
      "icon\tpreload",
      "",
      "   ",
      "shortcut icon",
    ]
    for (const rel of refused) expect(sanitizeHead({ link: [{ rel, href: "/x" }] }).link, rel).toEqual([])
    expect(sanitizeHead({ link: [{ href: "/x" }, { rel: "icon" }, { REL: "icon", href: "/x" }] }).link).toEqual([])
  })

  test("link keeps href, hreflang, media, sizes, type and title, and drops key and every other attribute", () => {
    const out = sanitizeHead({
      link: [
        {
          rel: "alternate",
          href: "/de",
          hreflang: "de",
          media: "screen",
          sizes: "any",
          type: "text/html",
          title: "De",
          key: "de",
          as: "script",
          crossorigin: "use-credentials",
          integrity: "sha256-x",
          imagesrcset: "/a 1x",
          onerror: "x",
          HREF: "javascript:x",
        },
      ],
    })
    expect({ ...out.link![0] }).toEqual({
      rel: "alternate",
      href: "/de",
      hreflang: "de",
      media: "screen",
      sizes: "any",
      type: "text/html",
      title: "De",
    })
  })

  test("an href is kept with no scheme or with http: or https:", () => {
    for (const href of [
      "https://a.example/x",
      "http://a.example/",
      "HTTPS://a.example/",
      "/x",
      "//cdn.example/x",
      "x.html",
      "?q",
      "#h",
      " https://a.example/",
      "javascript :x",
      "javascript&#58;alert(1)",
    ]) {
      expect(sanitizeHead({ link: [{ rel: "icon", href }] }).link, href).toHaveLength(1)
    }
  })

  test("an href with another scheme is dropped, read as the URL Standard reads it", () => {
    const hrefs = [
      "javascript:alert(1)",
      "JaVaScRiPt:alert(1)",
      "java\tscript:alert(1)",
      "java\nscript:alert(1)",
      "java\rscript:alert(1)",
      "  javascript:alert(1)",
      "\u0000javascript:alert(1)",
      "\u001f\u0020javascript:alert(1)\u0001",
      "data:text/html,<script>alert(1)</script>",
      "DATA:image/svg+xml,<svg onload=alert(1)>",
      "vbscript:msgbox(1)",
      "blob:https://a.example/1",
      "file:///etc/passwd",
      "ftp://a.example/",
    ]
    for (const href of hrefs)
      expect(sanitizeHead({ link: [{ rel: "icon", href }] }).link, JSON.stringify(href)).toEqual([])
  })

  test("an entity in an href stays text when it is written", () => {
    expect(renderSafe({ link: [{ rel: "icon", href: "javascript&#58;alert(1)" }] }).head).toEqual([
      '<link rel="icon" href="javascript&amp;#58;alert(1)" data-hamur-head>',
    ])
  })

  test("script keeps the application/json and application/ld+json types and innerHTML, and drops id and key", () => {
    const out = sanitizeHead({
      script: [
        { type: "application/ld+json", innerHTML: '{"@type":"Thing"}', id: "ld", key: "k" },
        { type: " Application/JSON ", innerHTML: "{}" },
        {
          type: "application/json",
          innerHTML: "{}",
          src: "https://evil.example/x.js",
          onload: "x",
          textContent: "alert(1)",
          nonce: "n",
          async: "",
        },
      ],
    })
    expect(out.script!.map((tag) => ({ ...tag }))).toEqual([
      { type: "application/ld+json", innerHTML: '{"@type":"Thing"}' },
      { type: "application/json", innerHTML: "{}" },
      { type: "application/json", innerHTML: "{}" },
    ])
  })

  test("a data script cannot plant an element id the app looks up", () => {
    for (const id of ["__hamur_payload", "__hamur_modules", "__hamur", "app"]) {
      expect(renderSafe({ script: [{ type: "application/json", id, innerHTML: '{"x":1}' }] }).head).toEqual([
        '<script type="application/json" data-hamur-head>{"x":1}</script>',
      ])
    }
  })

  test("key cannot take over another entry's slot", () => {
    const head = createHead()
    head.push({
      meta: [{ charset: "utf-8" }, { name: "viewport", content: "width=device-width" }],
      link: [{ rel: "canonical", href: "https://a.example/" }],
      jsonLd: { "@type": "Thing", "@id": "#t" },
    })
    head.push(
      sanitizeHead({
        meta: [
          { name: "a", content: "1", key: "charset" },
          { name: "b", content: "2", key: "name:viewport" },
        ],
        link: [{ rel: "icon", href: "/i.png", key: "canonical" }],
        script: [{ type: "application/json", innerHTML: "{}", key: "ld+json:#t" }],
      }),
    )
    expect(head.render().head).toEqual([
      '<meta charset="utf-8" data-hamur-head>',
      '<meta name="viewport" content="width=device-width" data-hamur-head>',
      '<link rel="canonical" href="https://a.example/" data-hamur-head>',
      '<script type="application/ld+json" data-hamur-head>{"@context":"https://schema.org","@type":"Thing","@id":"#t"}</script>',
      '<meta name="a" content="1" data-hamur-head>',
      '<meta name="b" content="2" data-hamur-head>',
      '<link rel="icon" href="/i.png" data-hamur-head>',
      '<script type="application/json" data-hamur-head>{}</script>',
    ])
  })

  test("a script of any other type, or with none, is dropped", () => {
    for (const type of [
      "module",
      "text/javascript",
      "application/javascript",
      "importmap",
      "speculationrules",
      "",
      "text/html",
      "application/json; x",
    ]) {
      expect(sanitizeHead({ script: [{ type, innerHTML: "alert(1)" }] }).script, type).toEqual([])
    }
    expect(
      sanitizeHead({
        script: [
          { innerHTML: "alert(1)" },
          { textContent: "alert(1)" },
          { src: "/a.js" },
          { TYPE: "application/json", innerHTML: "{}" },
        ],
      }).script,
    ).toEqual([])
  })

  test("a kept data script's body cannot close its tag", () => {
    expect(
      renderSafe({ script: [{ type: "application/json", innerHTML: "</script><script>alert(1)</script>" }] }).head,
    ).toEqual(['<script type="application/json" data-hamur-head><\\/script><script>alert(1)<\\/script></script>'])
  })

  test("jsonLd stays and renders escaped; a value that is not an object is dropped", () => {
    expect(renderSafe({ jsonLd: { "@type": "Person", name: "</script><x>" } }).head).toEqual([
      '<script type="application/ld+json" data-hamur-head>{"@context":"https://schema.org","@type":"Person","name":"\\u003c/script>\\u003cx>"}</script>',
    ])
    expect(sanitizeHead({ jsonLd: [{ "@type": "A" }, { "@type": "B" }] }).jsonLd).toHaveLength(2)
    for (const jsonLd of ["x", null, [{ "@type": "A" }, "x"], 1])
      expect(sanitizeHead({ jsonLd }).jsonLd).toBeUndefined()
  })

  test("title and titleTemplate are kept as strings only", () => {
    expect({ ...sanitizeHead({ title: "T", titleTemplate: "%s · S" }) }).toEqual({
      title: "T",
      titleTemplate: "%s · S",
    })
    expect({ ...sanitizeHead({ title: 1, titleTemplate: () => "x" }) }).toEqual({})
  })

  test("tagPosition and tagPriority stay on a kept tag when they are valid", () => {
    const out = sanitizeHead({
      link: [
        { rel: "icon", href: "/i", tagPosition: "bodyClose", tagPriority: "low" },
        { rel: "icon", href: "/j", tagPosition: "body", tagPriority: 1 },
      ],
      script: [{ type: "application/json", innerHTML: "{}", tagPosition: "bodyOpen", tagPriority: "critical" }],
      meta: [{ name: "a", content: "b", tagPriority: "high", tagPosition: "bodyClose" }],
    })
    expect(out.link!.map((tag) => ({ ...tag }))).toEqual([
      { rel: "icon", href: "/i", tagPosition: "bodyClose", tagPriority: "low" },
      { rel: "icon", href: "/j" },
    ])
    expect({ ...out.script![0] }).toEqual({
      type: "application/json",
      innerHTML: "{}",
      tagPosition: "bodyOpen",
      tagPriority: "critical",
    })
    expect({ ...out.meta![0] }).toEqual({ name: "a", content: "b", tagPriority: "high" })
  })

  test("an attribute value that is not a string is dropped", () => {
    expect({ ...sanitizeHead({ meta: [{ name: "a", content: 1, media: { toString: () => "x" } }] }).meta![0] }).toEqual(
      { name: "a" },
    )
  })

  test("input that is not an object, and lists that are not lists, give nothing", () => {
    for (const input of [null, undefined, "x", 1, [], [{ title: "T" }]]) expect({ ...sanitizeHead(input) }).toEqual({})
    expect({ ...sanitizeHead({ meta: { name: "a" }, link: "x", script: null }) }).toEqual({})
    expect(sanitizeHead({ meta: [null, "x", 1, [{ name: "a" }]] }).meta).toEqual([])
  })

  test("an own __proto__ key is dropped and cannot set the prototype of what comes out", () => {
    const input = JSON.parse(
      '{"title":"T","__proto__":{"style":[{"innerHTML":"x"}],"script":[{"innerHTML":"alert(1)"}]},"meta":[{"name":"a","content":"b","__proto__":{"http-equiv":"refresh"}}],"htmlAttrs":{"__proto__":{"onload":"x"},"lang":"en"}}',
    ) as unknown
    const out = sanitizeHead(input)
    expect(Object.getPrototypeOf(out)).toBeNull()
    expect(Object.keys(out).sort()).toEqual(["htmlAttrs", "meta", "title"])
    expect(Object.keys(out.meta![0]!)).toEqual(["name", "content"])
    expect(Object.getPrototypeOf(out.meta![0])).toBeNull()
    expect(Object.keys(out.htmlAttrs!)).toEqual(["lang"])
    expect(renderSafe(input).head).toEqual(["<title>T</title>", '<meta name="a" content="b" data-hamur-head>'])
  })

  test("inherited keys are not read", () => {
    const input = Object.assign(
      Object.create({
        style: [{ innerHTML: "x" }],
        script: [{ innerHTML: "alert(1)" }],
        base: { href: "/x" },
      }) as object,
      { title: "T" },
    )
    const meta = Object.assign(Object.create({ "http-equiv": "refresh", charset: "x" }) as object, {
      name: "a",
      content: "b",
    })
    const link = Object.assign(Object.create({ rel: "stylesheet" }) as object, { href: "/a.css" })
    expect({ ...sanitizeHead(input) }).toEqual({ title: "T" })
    expect(renderSafe({ meta: [meta], link: [link] }).head).toEqual(['<meta name="a" content="b" data-hamur-head>'])
  })

  test("constructor, toString and other built-in names are not allowed keys", () => {
    expect({ ...sanitizeHead({ constructor: { name: "x" }, toString: "x", hasOwnProperty: "x", valueOf: 1 }) }).toEqual(
      {},
    )
    expect(
      sanitizeHead({ meta: [{ name: "a", constructor: "x", toString: "y" }] }).meta!.map((tag) => ({ ...tag })),
    ).toEqual([{ name: "a" }])
  })

  test("an attribute value that tries to break out of its quotes is written escaped", () => {
    expect(
      renderSafe({
        meta: [{ name: "description", content: '"><script>alert(1)</script>' }],
        htmlAttrs: { lang: '"onload="x' },
      }),
    ).toEqual({
      ...nothing,
      htmlAttrs: 'lang="&quot;onload=&quot;x" data-hamur-head-attrs="lang"',
      head: ['<meta name="description" content="&quot;&gt;&lt;script&gt;alert(1)&lt;/script&gt;" data-hamur-head>'],
    })
  })

  test("in dev unknown SEO keys warn once per key across spreads and useHeadSafe drops", async () => {
    const dir = await mkdtemp(join(tmpdir(), "hamur-head-safe-"))
    const warn = console.warn
    const lines: unknown[] = []
    try {
      const result = await Bun.build({
        entrypoints: [join(import.meta.dir, "head.ts")],
        outdir: dir,
        target: "bun",
        define: { "import.meta.dev": "true" },
      })
      expect(result.success).toBe(true)
      const dev = (await import(join(dir, "head.js"))) as typeof import("./head.ts")
      console.warn = (line: unknown) => void lines.push(line)
      const extra = { ogImageWidth: 1200, unknown: "secret", constructor: "private" }
      const seo = { title: "News", titleTemplate: "%s", articleTag: "news", ...extra }
      dev.seoMetaToHead(seo)
      dev.seoMetaToHead(seo)
      seoMetaToHead(seo)
      expect(lines.splice(0)).toEqual([
        "[hamur] " + diagnostic("HAMUR_W3086", "useSeoMeta does not know ogImageWidth; write ogImage: { url, width }"),
        "[hamur] " + diagnostic("HAMUR_W3086", "useSeoMeta does not know unknown; write custom meta tags with useHead"),
        "[hamur] " +
          diagnostic("HAMUR_W3086", "useSeoMeta does not know constructor; write custom meta tags with useHead"),
      ])
      const many = Object.fromEntries(Array.from({ length: 257 }, (_, i) => [`extra${i}`, "value"]))
      dev.seoMetaToHead({ title: "News", ...many })
      expect(lines.splice(0)).toHaveLength(257)
      for (let i = 0; i < 300; i++) dev.sanitizeHead({ [`k${i}`]: 1 })
      lines.length = 0
      dev.seoMetaToHead({ ...seo, ...many })
      expect(lines).toHaveLength(0)
    } finally {
      console.warn = warn
      await rm(dir, { recursive: true, force: true })
    }
  })

  test("in dev each drop logs one line, once, without the value", async () => {
    const dir = await mkdtemp(join(tmpdir(), "hamur-head-safe-"))
    const warn = console.warn
    const lines: unknown[] = []
    try {
      const result = await Bun.build({
        entrypoints: [join(import.meta.dir, "head.ts")],
        outdir: dir,
        target: "bun",
        define: { "import.meta.dev": "true" },
      })
      expect(result.success).toBe(true)
      const dev = (await import(join(dir, "head.js"))) as typeof import("./head.ts")
      console.warn = (line: unknown) => void lines.push(line)
      const input = {
        meta: [{ "http-equiv": "refresh", content: "0;url=secret-value" }],
        link: [
          { rel: "icon", href: "javascript:secret()" },
          { rel: "stylesheet", href: "/a.css" },
        ],
        script: [{ type: "module", innerHTML: "secret()" }],
        style: [{ innerHTML: "secret{}" }],
      }
      dev.sanitizeHead(input)
      dev.sanitizeHead(input)
    } finally {
      console.warn = warn
      await rm(dir, { recursive: true, force: true })
    }
    expect(lines).toEqual([
      "[hamur] " + diagnostic("HAMUR_W3006", 'useHeadSafe dropped meta[0]["http-equiv"]: not an allowed attribute'),
      "[hamur] " + diagnostic("HAMUR_W3006", "useHeadSafe dropped meta[0]: no name or property"),
      "[hamur] " +
        diagnostic("HAMUR_W3006", 'useHeadSafe dropped link[0].href: the scheme "javascript:" is not http: or https:'),
      "[hamur] " + diagnostic("HAMUR_W3006", 'useHeadSafe dropped link[1]: rel "stylesheet" is not allowed'),
      "[hamur] " +
        diagnostic(
          "HAMUR_W3006",
          'useHeadSafe dropped script[0]: type "module" is not application/json or application/ld+json',
        ),
      "[hamur] " + diagnostic("HAMUR_W3006", "useHeadSafe dropped style: not allowed"),
    ])
  })

  test("in dev the once-only memory of drop lines stays bounded", async () => {
    const dir = await mkdtemp(join(tmpdir(), "hamur-head-safe-"))
    const warn = console.warn
    const lines: unknown[] = []
    try {
      const result = await Bun.build({
        entrypoints: [join(import.meta.dir, "head.ts")],
        outdir: dir,
        target: "bun",
        define: { "import.meta.dev": "true" },
      })
      expect(result.success).toBe(true)
      const dev = (await import(join(dir, "head.js"))) as typeof import("./head.ts")
      console.warn = (line: unknown) => void lines.push(line)
      for (let i = 0; i < 300; i++) dev.sanitizeHead({ [`k${i}`]: 1 })
      dev.sanitizeHead({ k0: 1 })
    } finally {
      console.warn = warn
      await rm(dir, { recursive: true, force: true })
    }
    expect(lines).toHaveLength(301)
    expect(lines.at(-1)).toBe("[hamur] " + diagnostic("HAMUR_W3006", "useHeadSafe dropped k0: not allowed"))
  })

  test("outside dev nothing is logged", () => {
    const warn = console.warn
    const lines: unknown[] = []
    console.warn = (line: unknown) => void lines.push(line)
    try {
      sanitizeHead({ style: [{ innerHTML: "x" }], meta: [{ charset: "x" }] })
    } finally {
      console.warn = warn
    }
    expect(lines).toEqual([])
  })
})

const site: SiteConfig = {
  url: undefined,
  name: undefined,
  description: undefined,
  env: "production",
  indexable: true,
  canonicalQuery: [],
  headDefaults: true,
  tenant: "base",
}

describe("server entries", () => {
  test('render marks a server entry\'s tags data-hamur-head="s" and the others as before', () => {
    const head = createHead()
    head.push({ meta: [{ name: "description", content: "d" }] })
    head.push(
      {
        meta: [
          { property: "og:title", content: "T" },
          { property: "og:image", content: "/a.png" },
          { property: "og:image", content: "/b.png" },
        ],
        link: [{ rel: "alternate", href: "/de", hreflang: "de" }],
        script: [{ type: "application/ld+json", innerHTML: "{}" }],
      },
      { server: true },
    )
    expect(head.render().head).toEqual([
      '<meta name="description" content="d" data-hamur-head>',
      '<meta property="og:title" content="T" data-hamur-head="s">',
      '<meta property="og:image" content="/a.png" data-hamur-head="s">',
      '<meta property="og:image" content="/b.png" data-hamur-head="s">',
      '<link rel="alternate" href="/de" hreflang="de" data-hamur-head="s">',
      '<script type="application/ld+json" data-hamur-head="s">{}</script>',
    ])
  })

  test("a later client entry with the same key wins the server render and is not marked", () => {
    const head = createHead()
    head.push({ meta: [{ property: "og:title", content: "server" }] }, { server: true })
    head.push({ meta: [{ property: "og:title", content: "client" }] })
    expect(head.render().head).toEqual(['<meta property="og:title" content="client" data-hamur-head>'])
  })

  test("the twitter card added beside a server og:image is a server tag", () => {
    const head = createHead({ site })
    head.push({ meta: [{ property: "og:image", content: "https://a.example/a.png" }] }, { server: true })
    expect(head.render().head).toEqual([
      '<meta property="og:image" content="https://a.example/a.png" data-hamur-head="s">',
      '<meta name="twitter:card" content="summary_large_image" data-hamur-head="s">',
    ])
  })

  test("attributes only a server entry sets are not listed as owned, so the client keeps them", () => {
    const head = createHead()
    head.push({ htmlAttrs: { lang: "tr", class: "a" } }, { server: true })
    head.push({ htmlAttrs: { class: "b" } })
    expect(head.render().htmlAttrs).toBe('lang="tr" class="b" data-hamur-head-attrs="class"')
  })

  test("apply keeps the server tags after hydration and a navigation, until a client tag takes the same slot", () => {
    const server = createHead()
    server.push({ title: "Page", meta: [{ name: "description", content: "d" }] })
    server.push({ meta: [{ property: "og:title", content: "OG" }] }, { server: true })
    const doc = fakeDocument()
    for (const html of server.render().head) {
      const match = /^<(\w+) (.*?)>/.exec(html)
      if (!match || match[1] === "title") continue
      const el = fakeElement(match[1]!)
      for (const [, name, value] of match[2]!.matchAll(/([\w:-]+)(?:="([^"]*)")?/g)) el.setAttribute(name!, value ?? "")
      doc.head.append(el)
    }
    const ogOf = () =>
      doc.head.children
        .filter((el) => el.getAttribute("property") === "og:title")
        .map((el) => [el.getAttribute("content"), el.getAttribute("data-hamur-head")])
    expect(ogOf()).toEqual([["OG", "s"]])

    const client = createHead({ document: doc })
    const page = client.push({ title: "Page", meta: [{ name: "description", content: "d" }] })
    client.apply()
    expect(ogOf()).toEqual([["OG", "s"]])
    expect(doc.head.children.filter((el) => el.getAttribute("name") === "description")).toHaveLength(1)

    page.dispose()
    client.push({ title: "Next", meta: [{ property: "og:title", content: "client" }] })
    client.apply()
    expect(ogOf()).toEqual([["client", ""]])
    expect(doc.head.children.filter((el) => el.getAttribute("name") === "description")).toHaveLength(0)
  })

  test("a server entry that won a slot on the server leaves one tag after hydration, never two", () => {
    const server = createHead()
    server.push({
      meta: [
        { name: "description", content: "B" },
        { property: "og:image", content: "/b.png" },
      ],
    })
    server.push(
      {
        meta: [
          { name: "description", content: "A" },
          { property: "og:image", content: "/a1.png" },
          { property: "og:image", content: "/a2.png" },
        ],
      },
      { server: true },
    )
    const doc = fakeDocument()
    for (const html of server.render().head) {
      const match = /^<(\w+) (.*?)>/.exec(html)!
      const el = fakeElement(match[1]!)
      for (const [, name, value] of match[2]!.matchAll(/([\w:-]+)(?:="([^"]*)")?/g)) el.setAttribute(name!, value ?? "")
      doc.head.append(el)
    }
    expect(doc.head.children.map((el) => el.getAttribute("content"))).toEqual(["A", "/a1.png", "/a2.png"])
    const client = createHead({ document: doc })
    client.push({
      meta: [
        { name: "description", content: "B" },
        { property: "og:image", content: "/b.png" },
      ],
    })
    client.apply()
    expect(doc.head.children.map((el) => [el.getAttribute("content"), el.getAttribute("data-hamur-head")])).toEqual([
      ["B", ""],
      ["/b.png", ""],
    ])
  })

  test("a server entry's title and titleTemplate are not used, so the server and the client resolve the same title", () => {
    const head = createHead()
    head.push({ titleTemplate: "%s | Site", title: "Server" }, { server: true })
    head.push({ title: "Post" })
    expect(head.render().head).toEqual(["<title>Post</title>"])
    const doc = fakeDocument()
    const client = createHead({ document: doc })
    client.push({ title: "Post" })
    client.apply()
    expect(doc.title).toBe("Post")
  })

  test("the render cache of a fixed head keeps the server mark apart", () => {
    const input = fixedHead({ meta: [{ name: "x", content: "y" }] })
    const plain = createHead()
    plain.push(input)
    expect(plain.render().head).toEqual(['<meta name="x" content="y" data-hamur-head>'])
    const server = createHead()
    server.push(input, { server: true })
    expect(server.render().head).toEqual(['<meta name="x" content="y" data-hamur-head="s">'])
    const again = createHead()
    again.push(input)
    expect(again.render().head).toEqual(['<meta name="x" content="y" data-hamur-head>'])
  })

  test("a list of fixed heads renders as the same heads unfixed, apart for each site and noindex", () => {
    const tags: Record<"config" | "site" | "route", HeadInput> = {
      config: { meta: [{ charset: "utf-8" }], link: [{ rel: "alternate", hreflang: "de", href: "/de" }] },
      site: { meta: [{ property: "og:type", content: "website" }] },
      route: { title: "Home" },
    }
    const fixedTags: typeof tags = {
      config: fixedHead(structuredClone(tags.config)),
      site: fixedHead(structuredClone(tags.site)),
      route: fixedHead(structuredClone(tags.route)),
    }
    const hidden = { indexable: false } as SiteConfig
    const render = (heads: typeof tags, options: Parameters<typeof createHead>[0] = {}) => {
      const head = createHead(options)
      head.push(heads.route, { layer: "route" })
      head.push(heads.config, { layer: "config" })
      head.push(heads.site, { layer: "base" })
      return head.render()
    }
    for (const options of [{}, { noindex: true }, { site: hidden }, {}, { noindex: true }, { site: hidden }]) {
      const first = render(fixedTags, options)
      expect(first).toEqual(render(tags, options))
      first.head.push("<meta name=changed>")
      expect(render(fixedTags, options)).toEqual(render(tags, options))
    }
    expect(render(fixedTags).head).toContain('<link rel="alternate" hreflang="de" href="/de" data-hamur-head>')
    expect(render(fixedTags, { noindex: true }).head.join("")).not.toContain("hreflang")
    expect(render(fixedTags, { site: hidden }).head.join("")).not.toContain("hreflang")
    const partly = createHead()
    partly.push(fixedTags.config, { layer: "config" })
    partly.push({ title: "Other" }, { layer: "route" })
    expect(partly.render().head).toContain("<title>Other</title>")
  })

  test("apply leaves out a server entry pushed on the client", () => {
    const doc = fakeDocument()
    const head = createHead({ document: doc })
    head.push({ title: "S", meta: [{ name: "x", content: "y" }] }, { server: true })
    head.apply()
    expect(doc.head.children).toHaveLength(0)
    expect(doc.title).toBe("original")
  })
})

describe("page scripts", () => {
  const copy = { type: "module", src: "/_hamur/copy.js", "data-hamur-script": "" } as const
  const toggle = {
    type: "module",
    src: "/_hamur/toggle.js",
    "data-hamur-script": "",
    integrity: "sha384-dA==",
    crossorigin: "anonymous",
  } as const
  const scripts = (element: FakeElement) => element.children.map((child) => child.getAttribute("src"))

  test("render writes one tag for each src in <head> whatever its tagPosition, by its priority, and lists the digest of its own integrity", () => {
    const head = createHead({ nonce: "Tg==" })
    for (let i = 0; i < 10; i++) head.push({ script: [copy] })
    head.push({ script: [{ ...toggle, tagPosition: "bodyOpen" }] })
    head.push({ script: [{ type: "module", src: "/_hamur/first.js", "data-hamur-script": "", tagPriority: "high" }] })
    const out = head.render()
    expect(out.head).toEqual([
      '<script type="module" src="/_hamur/first.js" data-hamur-script="" nonce="Tg==" data-hamur-head></script>',
      '<script type="module" src="/_hamur/copy.js" data-hamur-script="" nonce="Tg==" data-hamur-head></script>',
      '<script type="module" src="/_hamur/toggle.js" data-hamur-script="" integrity="sha384-dA==" crossorigin="anonymous" nonce="Tg==" data-hamur-head></script>',
    ])
    expect([out.bodyOpen, out.bodyClose]).toEqual([[], []])
    expect(scriptDigestsOf(out)).toEqual(["'sha384-dA=='"])
  })

  test("preloadPageScripts writes each as a modulepreload in its place and leaves every other tag", () => {
    const head = createHead({ nonce: "Tg==" })
    head.push({ script: [{ src: "/own.js" }] })
    head.push({ script: [copy, { ...toggle, tagPosition: "bodyClose" }] }, { server: true })
    const out = preloadPageScripts(head.render())
    expect(out.head).toEqual([
      '<script src="/own.js" nonce="Tg==" data-hamur-head></script>',
      '<link rel="modulepreload" href="/_hamur/copy.js" data-hamur-script="" nonce="Tg==" data-hamur-head="s">',
      '<link rel="modulepreload" href="/_hamur/toggle.js" data-hamur-script="" integrity="sha384-dA==" crossorigin="anonymous" nonce="Tg==" data-hamur-head="s">',
    ])
    expect(scriptDigestsOf(out)).toEqual(["'sha384-dA=='"])
  })

  test("a tag whose data-hamur-script has a value, as a tag of @hamur/scripts, is not a page script", () => {
    const head = createHead({ document: fakeDocument() })
    const listed = takePageScripts(head, () => {})
    head.push({ script: [{ src: "/stats.js", "data-hamur-script": "stats" }] })
    const tag = '<script src="/stats.js" data-hamur-script="stats" data-hamur-head></script>'
    expect(preloadPageScripts(head.render()).head).toEqual([tag])
    expect(listed()).toEqual([])
  })

  test("with takePageScripts, apply neither adds nor removes their tags and the list follows the entries in head order", () => {
    const doc = fakeDocument()
    const link = fakeElement("link")
    link.setAttribute("rel", "modulepreload")
    link.setAttribute("data-hamur-script", "")
    link.setAttribute("data-hamur-head", "")
    doc.head.append(link)
    const head = createHead({ document: doc })
    const listed = takePageScripts(head, () => {})
    expect(listed()).toEqual([])
    const entry = head.push({ script: [{ ...copy, tagPriority: "low" }] })
    head.push({ script: [toggle, copy, { src: "/own.js" }] })
    head.apply()
    expect(scripts(doc.head)).toEqual([null, "/own.js"])
    expect(listed()).toEqual([
      { src: "/_hamur/copy.js" },
      { src: "/_hamur/toggle.js", integrity: "sha384-dA==", crossorigin: "anonymous" },
    ])
    entry.dispose()
    head.apply()
    expect(doc.head.children[0]).toBe(link)
    expect(listed().map(({ src }) => src)).toEqual(["/_hamur/toggle.js", "/_hamur/copy.js"])
  })

  test("apply calls back each time a page script is named, and not when none is; a server entry does not count", () => {
    const doc = fakeDocument()
    const head = createHead({ document: doc })
    const seen: string[][] = []
    const listed = takePageScripts(head, () => void seen.push(listed().map(({ src }) => src)))
    head.push({ script: [toggle] }, { server: true })
    head.push({ title: "Page" })
    head.apply()
    expect(seen).toEqual([])
    const entry = head.push({ script: [copy] })
    head.apply()
    head.apply()
    expect(seen).toEqual([["/_hamur/copy.js"], ["/_hamur/copy.js"]])
    entry.dispose()
    head.apply()
    expect(seen).toHaveLength(2)
    expect(scripts(doc.head)).toEqual([])
  })

  test("apply keeps the tag and the modulepreload the server wrote when no entry names them", () => {
    const doc = fakeDocument()
    const served = ["script", "link"].map((name) => {
      const el = fakeElement(name)
      el.setAttribute("data-hamur-script", "")
      el.setAttribute("data-hamur-head", "")
      doc.head.append(el)
      return el
    })
    createHead({ document: doc }).apply()
    expect(doc.head.children).toEqual(served)
  })
})

describe("function innerHTML and hydrationSafe", () => {
  const theme = () => {
    document.documentElement.className = localStorage.getItem("theme") ?? "light"
  }

  test("render writes a function innerHTML as (<source>)() with the nonce and the server mark, and lists its text for the hash policy", () => {
    const head = createHead({ nonce: "Tg==" })
    head.push({ script: [{ innerHTML: theme }, { innerHTML: "window.x = 1" }] })
    const out = head.render()
    const text = `(${theme.toString()})()`
    expect(out.head).toEqual([
      `<script nonce="Tg==" data-hamur-head="s">${text}</script>`,
      `<script nonce="Tg==" data-hamur-head>window.x = 1</script>`,
    ])
    expect(inlineScriptsOf(out)).toEqual([text, "window.x = 1"])
  })

  test("apply keeps the server's script of a function innerHTML and writes none of its own", () => {
    const doc = fakeDocument()
    const served = fakeElement("script")
    served.setAttribute("data-hamur-head", "s")
    served.textContent = `(${theme.toString()})()`
    doc.head.append(served)
    const head = createHead({ document: doc })
    const entry = head.push({ script: [{ innerHTML: theme }] })
    head.apply()
    expect(doc.head.children).toEqual([served])
    entry.dispose()
    head.apply()
    expect(doc.head.children).toEqual([served])
  })

  test("an htmlAttrs name in hydrationSafe keeps the value a script set at hydration and takes the entry's next value", () => {
    const server = createHead()
    server.push({ htmlAttrs: { class: "light", lang: "en" }, hydrationSafe: ["class"] })
    const rendered = server.render()
    expect(rendered.htmlAttrs).toBe('class="light" lang="en" data-hamur-head-attrs="class,lang"')

    const doc = fakeDocument()
    for (const [, name, value] of rendered.htmlAttrs.matchAll(/([\w-]+)="([^"]*)"/g))
      doc.documentElement.setAttribute(name!, value!)
    doc.documentElement.setAttribute("class", "dark")
    const client = createHead({ document: doc })
    const entry = client.push({ htmlAttrs: { class: "light", lang: "en" }, hydrationSafe: ["class"] })
    client.apply()
    expect(doc.documentElement.getAttribute("class")).toBe("dark")
    client.push({ title: "next" })
    client.apply()
    expect(doc.documentElement.getAttribute("class")).toBe("dark")
    entry.patch({ htmlAttrs: { class: "sepia", lang: "en" }, hydrationSafe: ["class"] })
    client.apply()
    expect(doc.documentElement.getAttribute("class")).toBe("sepia")
  })

  test("without hydrationSafe the first apply sets the attribute back to the entry's value", () => {
    const doc = fakeDocument()
    doc.documentElement.setAttribute("class", "dark")
    doc.documentElement.setAttribute("data-hamur-head-attrs", "class")
    const client = createHead({ document: doc })
    client.push({ htmlAttrs: { class: "light" } })
    client.apply()
    expect(doc.documentElement.getAttribute("class")).toBe("light")
  })

  test("a hydrationSafe name the server did not write is set by the first apply", () => {
    const doc = fakeDocument()
    const client = createHead({ document: doc })
    client.push({ bodyAttrs: { "data-theme": "dark" }, hydrationSafe: ["data-theme"] })
    client.apply()
    expect(doc.body.getAttribute("data-theme")).toBe("dark")
  })
})

describe("apply works from what it applied", () => {
  /** A document whose `[data-hamur-head]` scans and `createElement` calls are counted. */
  function countedDocument() {
    const doc = fakeDocument()
    const counts = { scans: 0, created: 0 }
    for (const root of [doc.head, doc.body]) {
      const query: (selector: string) => FakeElement[] = root.querySelectorAll
      root.querySelectorAll = (selector: string) => {
        if (selector === "[data-hamur-head]") counts.scans++
        return query(selector)
      }
    }
    const create = doc.createElement
    doc.createElement = (name) => {
      counts.created++
      return create(name)
    }
    return { doc, counts }
  }
  const markup = (root: FakeElement): string =>
    root.children
      .map((el) => {
        const attrs = [...el.attrs].map(([name, value]) => ` ${name}="${value}"`).join("")
        return `<${el.tagName.toLowerCase()}${attrs}>${el.textContent ?? ""}</${el.tagName.toLowerCase()}>`
      })
      .join("")

  test("a second apply() with the same entries reads and writes nothing", () => {
    const { doc, counts } = countedDocument()
    const head = createHead({ document: doc })
    head.push({
      title: "T",
      meta: [{ name: "description", content: "d" }],
      link: [{ rel: "stylesheet", href: "/a.css" }],
      script: [{ src: "/end.js", tagPosition: "bodyClose" }],
    })
    head.apply()
    expect(counts.scans).toBe(2)
    const before = { scans: counts.scans, created: counts.created, head: [...doc.head.children] }
    head.apply()
    head.apply()
    expect(counts.scans).toBe(before.scans)
    expect(counts.created).toBe(before.created)
    expect(doc.head.children).toHaveLength(before.head.length)
    expect(doc.head.children.every((el, index) => el === before.head[index])).toBe(true)
  })

  test("a navigation that changes the description and keeps 20 other tags creates one element and removes one", () => {
    const { doc, counts } = countedDocument()
    const head = createHead({ document: doc })
    const kept = Array.from({ length: 20 }, (_, index) => ({ name: `kept-${index}`, content: String(index) }))
    head.push({ meta: kept }, { layer: "config" })
    const page = head.push({ meta: [{ name: "description", content: "one" }] })
    head.apply()
    const first = [...doc.head.children]
    const description = first.find((el) => el.getAttribute("name") === "description")!
    const created = counts.created
    page.dispose()
    head.push({ meta: [{ name: "description", content: "two" }] })
    head.apply()
    expect(counts.created).toBe(created + 1)
    expect(description.isConnected).toBe(false)
    expect(doc.head.children).toHaveLength(21)
    expect(first.filter((el) => el !== description).every((el) => el.isConnected)).toBe(true)
    expect(doc.head.children.find((el) => el.getAttribute("name") === "description")!.getAttribute("content")).toBe(
      "two",
    )
  })

  test("a tag a script removed is written again by the next apply()", () => {
    const doc = fakeDocument()
    const head = createHead({ document: doc })
    head.push({ meta: [{ name: "description", content: "d" }], style: [{ innerHTML: "a{}", tagPosition: "bodyOpen" }] })
    head.apply()
    const [meta] = doc.head.children
    const [style] = doc.body.children
    meta!.remove()
    style!.remove()
    head.apply()
    expect(doc.head.children).toHaveLength(1)
    expect(doc.head.children[0]).not.toBe(meta)
    expect(doc.head.children[0]!.getAttribute("content")).toBe("d")
    expect(doc.body.children).toHaveLength(1)
    expect(doc.body.children[0]!.textContent).toBe("a{}")
  })

  test("a server-held tag goes when an entry takes its slot on a later apply()", () => {
    const doc = fakeDocument()
    const served = fakeElement("meta")
    served.setAttribute("name", "description")
    served.setAttribute("content", "server")
    served.setAttribute("data-hamur-head", "s")
    doc.head.append(served)
    const head = createHead({ document: doc })
    head.push({ meta: [{ name: "robots", content: "all" }] })
    head.apply()
    expect(served.isConnected).toBe(true)
    head.push({ meta: [{ name: "description", content: "client" }] })
    head.apply()
    expect(served.isConnected).toBe(false)
    expect(doc.head.children.map((el) => el.getAttribute("content"))).toEqual(["all", "client"])
  })

  test("the first apply() after holdApply's release scans the document again", () => {
    const doc = fakeDocument()
    const head = createHead({ document: doc })
    head.push({ meta: [{ name: "robots", content: "all" }] })
    head.apply()
    const stale = fakeElement("meta")
    stale.setAttribute("name", "description")
    stale.setAttribute("data-hamur-head", "")
    doc.head.append(stale)
    const held = holdApply(head)
    held.release()
    held.head.apply()
    expect(stale.isConnected).toBe(false)
    expect(doc.head.children.map((el) => el.getAttribute("name"))).toEqual(["robots"])
  })

  test("a random sequence of push, dispose, apply and removed tags ends as a new manager over that document would", () => {
    const pool: HeadInput[] = [
      { title: "A", meta: [{ name: "description", content: "a" }] },
      {
        meta: [
          { name: "description", content: "b" },
          { property: "og:image", content: "1" },
          { property: "og:image", content: "2" },
        ],
      },
      { link: [{ rel: "stylesheet", href: "/a.css" }], style: [{ innerHTML: "a{}" }] },
      { style: [{ innerHTML: "a{}" }, { innerHTML: "a{}", key: "again" }] },
      { script: [{ src: "/x.js", tagPosition: "bodyClose" }], noscript: [{ innerHTML: "n", tagPosition: "bodyOpen" }] },
      { style: [{ innerHTML: "o{}", tagPosition: "bodyOpen" }], meta: [{ name: "robots", content: "all" }] },
      { noscript: [{ innerHTML: "n", tagPosition: "bodyOpen" }], link: [{ rel: "icon", href: "/i.png" }] },
      { meta: [{ name: "description", content: "c" }, { charset: "utf-8" }], base: { href: "/" } },
    ]
    const clone = (from: FakeElement, to: FakeElement) => {
      for (const child of from.children) {
        const copy = fakeElement(child.tagName.toLowerCase())
        for (const [name, value] of child.attrs) copy.setAttribute(name, value)
        copy.textContent = child.textContent
        to.append(copy)
      }
    }
    for (let seed = 1; seed <= 40; seed++) {
      let x = seed
      const random = (n: number) => {
        x = (Math.imul(x, 1103515245) + 12345) >>> 0
        return Math.floor((x / 4294967296) * n)
      }
      const server = createHead()
      server.push(pool[random(pool.length)]!)
      server.push({ meta: [{ name: "description", content: "held" }] }, { server: true })
      const rendered = server.render()
      const doc = fakeDocument()
      for (const [where, list] of [
        [doc.head, rendered.head],
        [doc.body, [...rendered.bodyOpen, ...rendered.bodyClose]],
      ] as const) {
        for (const html of list) {
          const match = /^<(\w+)((?: [^>]*)?)>([\s\S]*?)(?:<\/\w+>)?$/.exec(html)!
          if (match[1] === "title") continue
          const el = fakeElement(match[1]!)
          for (const [, name, value] of match[2]!.matchAll(/ ([\w:-]+)(?:="([^"]*)")?/g))
            el.setAttribute(name!, value ?? "")
          el.textContent = match[3] ?? ""
          where.append(el)
        }
      }
      const head = createHead({ document: doc })
      const live: Array<{ input: HeadInput; entry: { dispose(): void } }> = []
      const push = () => {
        const input = pool[random(pool.length)]!
        live.push({ input, entry: head.push(input) })
      }
      push()
      head.apply()
      for (let step = 0; step < 30; step++) {
        const op = random(4)
        if (op === 0) push()
        else if (op === 1 && live.length) live.splice(random(live.length), 1)[0]!.entry.dispose()
        else if (op === 2) head.apply()
        else {
          const marked = [...doc.head.children, ...doc.body.children].filter((el) => el.attrs.has("data-hamur-head"))
          if (marked.length) marked[random(marked.length)]!.remove()
        }
      }
      const fresh = fakeDocument()
      clone(doc.head, fresh.head)
      clone(doc.body, fresh.body)
      const made = createHead({ document: fresh })
      for (const { input } of live) made.push(input)
      head.apply()
      made.apply()
      expect(markup(doc.head), `seed ${seed}`).toBe(markup(fresh.head))
      expect(markup(doc.body), `seed ${seed}`).toBe(markup(fresh.body))
    }
  })
})

describe("holdApply", () => {
  /** The two `style` tags a server render wrote for a layout's `useHead`, which the client has not pushed yet. */
  function servedStyles() {
    const doc = fakeDocument()
    const server = createHead()
    server.push({
      style: [
        { innerHTML: "a{}", key: "docs" },
        { innerHTML: "b{}", key: "showcase" },
      ],
    })
    for (const tag of server.render().head) {
      const el = fakeElement("style")
      el.setAttribute("data-hamur-head", "")
      el.textContent = tag.replace(/^<style data-hamur-head>|<\/style>$/g, "")
      doc.head.append(el)
    }
    return doc
  }

  test("without it, an apply before the layout's entry is pushed removes the server's style tags", () => {
    const doc = servedStyles()
    const head = createHead({ document: doc })
    head.push({ script: [{ type: "application/ld+json", innerHTML: "{}" }] }, { layer: "plugin" })
    head.apply()
    expect(doc.head.children.map((el) => el.tagName)).toEqual(["SCRIPT"])
  })

  test("an apply asked while held runs once at release, with the entries the hydrating paint pushed, and keeps the server's tags", () => {
    const doc = servedStyles()
    const [docs, showcase] = doc.head.children
    const held = holdApply(createHead({ document: doc }))
    held.head.push({ script: [{ type: "application/ld+json", innerHTML: "{}" }] }, { layer: "plugin" })
    held.head.apply()
    held.head.apply()
    expect(doc.head.children).toHaveLength(2)
    expect(doc.head.children[0]).toBe(docs!)
    expect(doc.head.children[1]).toBe(showcase!)
    held.head.push({
      style: [
        { innerHTML: "a{}", key: "docs" },
        { innerHTML: "b{}", key: "showcase" },
      ],
    })
    held.head.push({ title: "Page" })
    held.release()
    expect(doc.title).toBe("Page")
    expect(doc.head.children[0]).toBe(docs!)
    expect(doc.head.children[1]).toBe(showcase!)
    expect(doc.head.children.map((el) => el.tagName)).toEqual(["STYLE", "STYLE", "SCRIPT"])
  })

  test("release without an asked apply leaves the document alone; after it, apply runs at once", () => {
    const doc = servedStyles()
    const held = holdApply(createHead({ document: doc }))
    held.release()
    expect(doc.head.children).toHaveLength(2)
    held.release()
    expect(doc.head.children).toHaveLength(2)
    held.head.push({ title: "Now" })
    held.head.apply()
    expect(doc.title).toBe("Now")
    expect(doc.head.children).toHaveLength(0)
  })
})

describe("the noindex alternates rule", () => {
  const localized: HeadInput = {
    meta: [
      { property: "og:locale", content: "en_US" },
      { property: "og:locale:alternate", content: "de_DE" },
    ],
    link: [
      { rel: "canonical", href: "https://a.example/en" },
      { rel: "alternate", hreflang: "de", href: "https://a.example/de" },
      { rel: "alternate", hreflang: "x-default", href: "https://a.example/en" },
      { rel: "alternate", type: "application/rss+xml", href: "/feed.xml" },
    ],
    htmlAttrs: { lang: "en", dir: "ltr" },
  }
  const kept = [
    '<meta property="og:locale" content="en_US" data-hamur-head>',
    '<link rel="canonical" href="https://a.example/en" data-hamur-head>',
    '<link rel="alternate" type="application/rss+xml" href="/feed.xml" data-hamur-head>',
  ]
  const alternates = (html: string[]) => html.filter((tag) => /hreflang|og:locale:alternate/.test(tag))
  const withRobots = (content: string, options: Parameters<typeof createHead>[0] = {}) => {
    const head = createHead(options)
    head.push(localized)
    head.push({ meta: [{ name: "robots", content }] })
    return head.render()
  }

  test("a robots meta holding noindex drops the alternates and keeps the canonical, og:locale, lang and dir", () => {
    const render = withRobots("noindex")
    expect(render.head.slice().sort()).toEqual(
      [...kept, '<meta name="robots" content="noindex" data-hamur-head>'].sort(),
    )
    expect(render.htmlAttrs).toContain('lang="en"')
    expect(render.htmlAttrs).toContain('dir="ltr"')
  })

  test("the three sources: a robots or googlebot meta, site.indexable false and the route rule", () => {
    expect(alternates(withRobots("noindex").head)).toEqual([])
    const googlebot = createHead()
    googlebot.push(localized)
    googlebot.push({ meta: [{ name: "googlebot", content: "noindex" }] })
    expect(alternates(googlebot.render().head)).toEqual([])
    const closed = createHead({ site: { ...site, indexable: false } })
    closed.push(localized)
    expect(closed.render().head.slice().sort()).toEqual(kept.slice().sort())
    const ruled = createHead({ noindex: true })
    ruled.push(localized)
    expect(ruled.render().head.slice().sort()).toEqual(kept.slice().sort())
  })

  test("a robots meta from an entry pushed before the alternates still counts", () => {
    const head = createHead()
    head.push({ meta: [{ name: "robots", content: "none" }] }, { layer: "config" })
    head.push(localized)
    expect(alternates(head.render().head)).toEqual([])
  })

  test("index, follow keeps the alternates", () => {
    expect(alternates(withRobots("index, follow").head)).toHaveLength(3)
    expect(alternates(withRobots("index, follow", { site }).head)).toHaveLength(3)
  })

  test("tokens split on commas and white space, case-insensitive: NoIndex and none match, noindexing does not", () => {
    expect(alternates(withRobots("NoIndex").head)).toEqual([])
    expect(alternates(withRobots("none").head)).toEqual([])
    expect(alternates(withRobots("max-snippet:-1 , noindex nofollow").head)).toEqual([])
    expect(alternates(withRobots("noindexing").head)).toHaveLength(3)
  })

  test("a link rel=alternate without hreflang stays, and an app's own hreflang links go", () => {
    const head = createHead()
    head.push({
      link: [
        { rel: "alternate", type: "application/rss+xml", href: "/feed.xml" },
        { rel: "alternate", hreflang: "fr", href: "/fr" },
        { rel: "Alternate Nofollow", hreflang: "tr", href: "/tr" },
      ],
      meta: [{ name: "robots", content: "noindex" }],
    })
    expect(head.render().head.filter((tag) => tag.includes("<link"))).toEqual([
      '<link rel="alternate" type="application/rss+xml" href="/feed.xml" data-hamur-head>',
    ])
  })

  test("apply() drops the alternates on a navigation to a noindex page and writes them back on the way out", () => {
    const doc = fakeDocument()
    const head = createHead({ document: doc })
    head.push(localized)
    const page = head.push({})
    const hreflangs = () =>
      doc.head.children
        .filter((el) => el.tagName === "LINK" && el.attrs.has("hreflang"))
        .map((el) => el.attrs.get("hreflang"))
    const alternateMetas = () =>
      doc.head.children.filter((el) => el.attrs.get("property") === "og:locale:alternate").length
    head.apply()
    expect(hreflangs()).toEqual(["de", "x-default"])
    expect(alternateMetas()).toBe(1)

    page.patch({ meta: [{ name: "robots", content: "noindex" }] })
    head.apply()
    expect(hreflangs()).toEqual([])
    expect(alternateMetas()).toBe(0)
    expect(doc.head.children.some((el) => el.attrs.get("rel") === "canonical")).toBe(true)
    expect(doc.head.children.some((el) => el.attrs.get("href") === "/feed.xml")).toBe(true)

    page.patch({})
    head.apply()
    expect(hreflangs()).toEqual(["de", "x-default"])
    expect(alternateMetas()).toBe(1)
  })

  test("setHeadNoindex flips the screen's route rule for apply(), also through holdApply", () => {
    const doc = fakeDocument()
    const held = holdApply(createHead({ document: doc }))
    held.release()
    held.head.push(localized)
    const hreflangs = () => doc.head.children.filter((el) => el.attrs.has("hreflang")).length
    held.head.apply()
    expect(hreflangs()).toBe(2)
    try {
      expect(setHeadNoindex(true)).toBe(true)
      expect(setHeadNoindex(true)).toBe(false)
      held.head.apply()
      expect(hreflangs()).toBe(0)
    } finally {
      expect(setHeadNoindex(false)).toBe(true)
    }
    held.head.apply()
    expect(hreflangs()).toBe(2)
  })
})

test("a tag getter can change the title before the head resolves it", () => {
  const head = createHead()
  const title = head.push({ title: "before" })
  head.push({
    get meta() {
      title.patch({ title: "after" })
      return []
    },
  })
  expect(head.render().head).toContain("<title>after</title>")
})
