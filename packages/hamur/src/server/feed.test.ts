import { afterEach, describe, expect, test } from "bun:test"
import { join } from "node:path"
import { createApp, type FakeApp } from "../../../../tests/utils/app.ts"
import { build } from "../build/build.ts"
import { createContext } from "../build/context.ts"
import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { bindSite, resolveSite, siteBase, type SiteInput } from "../shared/site.ts"
import { createEvent } from "./event.ts"
import { feed, type FeedInput } from "./feed.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

const apps: FakeApp[] = []
afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.cleanup()))
})

async function answer(
  input: FeedInput,
  options: { url?: string; site?: SiteInput; baseURL?: string } = {},
): Promise<Response> {
  const config = { public: {} }
  bindSite(
    config,
    resolveSite(siteBase("site" in options ? options.site : { url: "https://example.com" }, "production"), {}, "bun"),
  )
  const event = createEvent(new Request(options.url ?? "https://example.com/feed.xml"), {
    runtimeConfig: config,
    ...(options.baseURL === undefined ? {} : { baseURL: options.baseURL }),
  })
  return feed(() => input)(undefined, { event } as never)
}

const body = async (input: FeedInput, options?: Parameters<typeof answer>[1]) => (await answer(input, options)).text()
const failure = async (input: FeedInput, options?: Parameters<typeof answer>[1]) =>
  body(input, options).then(
    () => undefined,
    (error: Error) => error.message,
  )

const coded = (
  code: "HAMUR_E2347" | "HAMUR_E2348" | "HAMUR_E2349" | "HAMUR_E2350" | "HAMUR_E2351" | "HAMUR_E2352",
  text: string,
) => new DiagnosticError(code, text).message

const INPUT: FeedInput = {
  title: "Example blog",
  language: "en",
  items: [
    {
      title: "First & best",
      link: "/blog/first",
      published: "2026-11-01T10:00:00Z",
      description: "A <b>post</b>",
      content: "<p>Hi ]]> there</p>",
      categories: ["news", "dev"],
      author: { name: "Ada", email: "ada@example.com" },
    },
    {
      title: "Second",
      link: "https://other.example/second",
      id: "tag:example.com,2026:2",
      updated: new Date("2026-11-02T08:30:00Z"),
      enclosure: { url: "/a.mp3", type: "audio/mpeg", length: 1234 },
    },
  ],
}

const RSS = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:content="http://purl.org/rss/1.0/modules/content/">
  <channel>
    <title>Example blog</title>
    <link>https://example.com/</link>
    <description>Example blog</description>
    <atom:link href="https://example.com/feed.xml" rel="self" type="application/rss+xml"/>
    <language>en</language>
    <lastBuildDate>Mon, 02 Nov 2026 08:30:00 GMT</lastBuildDate>
    <item>
      <title>First &amp; best</title>
      <link>https://example.com/blog/first</link>
      <guid>https://example.com/blog/first</guid>
      <pubDate>Sun, 01 Nov 2026 10:00:00 GMT</pubDate>
      <description>A &lt;b&gt;post&lt;/b&gt;</description>
      <content:encoded><![CDATA[<p>Hi ]]]]><![CDATA[> there</p>]]></content:encoded>
      <category>news</category>
      <category>dev</category>
      <author>ada@example.com (Ada)</author>
    </item>
    <item>
      <title>Second</title>
      <link>https://other.example/second</link>
      <guid isPermaLink="false">tag:example.com,2026:2</guid>
      <pubDate>Mon, 02 Nov 2026 08:30:00 GMT</pubDate>
      <enclosure url="https://example.com/a.mp3" length="1234" type="audio/mpeg"/>
    </item>
  </channel>
</rss>
`

const ATOM = `<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns="http://www.w3.org/2005/Atom" xml:lang="en">
  <id>https://example.com/</id>
  <title>Example blog</title>
  <subtitle>Example blog</subtitle>
  <updated>2026-11-02T08:30:00.000Z</updated>
  <link rel="alternate" href="https://example.com/"/>
  <link rel="self" type="application/atom+xml" href="https://example.com/feed.xml"/>
  <entry>
    <id>https://example.com/blog/first</id>
    <title>First &amp; best</title>
    <link href="https://example.com/blog/first"/>
    <published>2026-11-01T10:00:00.000Z</published>
    <updated>2026-11-01T10:00:00.000Z</updated>
    <summary>A &lt;b&gt;post&lt;/b&gt;</summary>
    <content type="html">&lt;p&gt;Hi ]]&gt; there&lt;/p&gt;</content>
    <category term="news"/>
    <category term="dev"/>
    <author>
      <name>Ada</name>
      <email>ada@example.com</email>
    </author>
  </entry>
  <entry>
    <id>tag:example.com,2026:2</id>
    <title>Second</title>
    <link href="https://other.example/second"/>
    <updated>2026-11-02T08:30:00.000Z</updated>
    <link rel="enclosure" href="https://example.com/a.mp3" type="audio/mpeg" length="1234"/>
  </entry>
</feed>
`

const JSON_FEED = `{
  "version": "https://jsonfeed.org/version/1.1",
  "title": "Example blog",
  "home_page_url": "https://example.com/",
  "feed_url": "https://example.com/feed.json",
  "description": "Example blog",
  "language": "en",
  "items": [
    {
      "id": "https://example.com/blog/first",
      "url": "https://example.com/blog/first",
      "title": "First & best",
      "content_html": "<p>Hi ]]> there</p>",
      "summary": "A <b>post</b>",
      "date_published": "2026-11-01T10:00:00.000Z",
      "tags": [
        "news",
        "dev"
      ],
      "authors": [
        {
          "name": "Ada"
        }
      ]
    },
    {
      "id": "tag:example.com,2026:2",
      "url": "https://other.example/second",
      "title": "Second",
      "content_text": "Second",
      "date_modified": "2026-11-02T08:30:00.000Z",
      "attachments": [
        {
          "url": "https://example.com/a.mp3",
          "mime_type": "audio/mpeg",
          "size_in_bytes": 1234
        }
      ]
    }
  ]
}`

describe("rss", () => {
  test("a fixed item list equals the stored RSS 2.0 document", async () => {
    expect(await body(INPUT)).toBe(RSS)
  })

  test("the content type is application/rss+xml and rss is the default format", async () => {
    const response = await answer(INPUT)
    expect(response.headers.get("content-type")).toBe("application/rss+xml; charset=utf-8")
    expect(await answer({ ...INPUT, format: "rss" as const }).then((r) => r.text())).toBe(RSS)
  })

  test("a title with < & > ' and \" is escaped", async () => {
    const xml = await body({ title: `a < b & c > d 'e' "f"`, items: [] })
    expect(xml).toContain("<title>a &lt; b &amp; c &gt; d &apos;e&apos; &quot;f&quot;</title>")
  })

  test("characters illegal in XML 1.0 are removed from text and from CDATA", async () => {
    const xml = await body({
      title: "a\u0000b\u000Bc",
      items: [{ title: "T", link: "https://x.example/a", content: "<p>x\u0008y</p>" }],
    })
    expect(xml).toContain("<title>abc</title>")
    expect(xml).toContain("<![CDATA[<p>xy</p>]]>")
  })

  test("every ]]> in content is split", async () => {
    const xml = await body({ title: "T", items: [{ title: "A", link: "https://x.example/a", content: "]]>]]>" }] })
    expect(xml).toContain("<![CDATA[]]]]><![CDATA[>]]]]><![CDATA[>]]>")
  })

  test("dates are RFC 822 in GMT, from a string or a Date", async () => {
    const xml = await body({
      title: "T",
      updated: new Date("2026-03-05T04:05:06Z"),
      items: [{ title: "A", link: "https://x.example/a", published: "2026-03-04T00:00:00+02:00" }],
    })
    expect(xml).toContain("<pubDate>Tue, 03 Mar 2026 22:00:00 GMT</pubDate>")
    expect(xml).toContain("<lastBuildDate>Thu, 05 Mar 2026 04:05:06 GMT</lastBuildDate>")
  })
})

describe("atom", () => {
  test("a fixed item list equals the stored Atom 1.0 document", async () => {
    expect(await body({ ...INPUT, format: "atom" as const })).toBe(ATOM)
  })

  test("the content type is application/atom+xml", async () => {
    expect((await answer({ ...INPUT, format: "atom" as const })).headers.get("content-type")).toBe(
      "application/atom+xml; charset=utf-8",
    )
  })

  test("dates are RFC 3339", async () => {
    const xml = await body({
      title: "T",
      format: "atom" as const,
      items: [{ title: "A", link: "https://x.example/a", published: "2026-03-04T00:00:00+02:00" }],
    })
    expect(xml).toContain("<published>2026-03-03T22:00:00.000Z</published>")
    expect(xml).toContain("<updated>2026-03-03T22:00:00.000Z</updated>")
  })

  test("an item without published and updated is an error", async () => {
    expect(
      await failure({
        title: "T",
        format: "atom" as const,
        updated: "2026-01-01",
        items: [{ title: "A", link: "https://x.example/a" }],
      }),
    ).toBe(coded("HAMUR_E2350", 'feed: atom item "A" needs published or updated'))
  })

  test("a feed without items and without updated is an error", async () => {
    expect(await failure({ title: "T", format: "atom" as const, items: [] })).toBe(
      coded("HAMUR_E2351", "feed: atom feed needs updated when it has no items"),
    )
  })

  test("a feed without items takes updated", async () => {
    expect(await body({ title: "T", format: "atom" as const, updated: "2026-01-01T00:00:00Z", items: [] })).toContain(
      "<updated>2026-01-01T00:00:00.000Z</updated>",
    )
  })
})

describe("json feed", () => {
  test("a fixed item list equals the stored JSON Feed 1.1 document", async () => {
    expect(await body({ ...INPUT, format: "json" as const }, { url: "https://example.com/feed.json" })).toBe(JSON_FEED)
  })

  test("the content type is application/feed+json and the body parses", async () => {
    const response = await answer({ ...INPUT, format: "json" as const })
    expect(response.headers.get("content-type")).toBe("application/feed+json; charset=utf-8")
    const parsed = JSON.parse(await response.text()) as { version: string; items: unknown[] }
    expect(parsed.version).toBe("https://jsonfeed.org/version/1.1")
    expect(parsed.items).toHaveLength(2)
  })

  test("an item has content_html or content_text, never neither", async () => {
    const parsed = JSON.parse(
      await body({
        title: "T",
        format: "json" as const,
        items: [
          { title: "A", link: "https://x.example/a", description: "d" },
          { title: "B", link: "https://x.example/b" },
        ],
      }),
    ) as { items: Array<Record<string, unknown>> }
    expect(parsed.items.map((item) => item.content_text)).toEqual(["d", "B"])
    expect(parsed.items.every((item) => item.content_html === undefined)).toBe(true)
  })
})

describe("urls and errors", () => {
  test("a relative link resolves against site.url and a relative link under app.baseURL follows the browser rule", async () => {
    const xml = await body(
      {
        title: "T",
        items: [
          { title: "A", link: "/a" },
          { title: "B", link: "b" },
        ],
      },
      { baseURL: "/blog/", url: "https://example.com/blog/feed.xml" },
    )
    expect(xml).toContain("<link>https://example.com/blog/</link>")
    expect(xml).toContain("<link>https://example.com/a</link>")
    expect(xml).toContain("<link>https://example.com/blog/b</link>")
    expect(xml).toContain('<atom:link href="https://example.com/blog/feed.xml"')
  })

  test("an explicit link and the channel image resolve too", async () => {
    const xml = await body({ title: "T", link: "/about", image: "/logo.png", items: [] })
    expect(xml).toContain("<link>https://example.com/about</link>")
    expect(xml).toContain("<url>https://example.com/logo.png</url>")
  })

  test("a relative link without site.url throws", async () => {
    expect(await failure({ title: "T", items: [{ title: "A", link: "/a" }] }, { site: {} })).toBe(
      coded("HAMUR_E2348", 'feed: item link "/a" is relative and site.url is not set'),
    )
  })

  test("a link that cannot be resolved against site.url throws", async () => {
    expect(await failure({ title: "T", items: [{ title: "A", link: "//" }] })).toBe(
      coded("HAMUR_E2349", 'feed: item link "//" is not a URL'),
    )
  })

  test("a format other than rss, atom or json throws", async () => {
    expect(await failure({ title: "T", format: "xml" as never, items: [] })).toBe(
      coded("HAMUR_E2352", 'feed: format "xml" must be "rss", "atom" or "json"'),
    )
  })

  test("absolute links work without site.url, and the channel then has no link", async () => {
    const xml = await body(
      { title: "T", items: [{ title: "A", link: "https://x.example/a", published: "2026-01-01" }] },
      { site: {} },
    )
    expect(xml).toContain("<link>https://x.example/a</link>")
    expect(xml).not.toContain("<atom:link")
    expect(xml.split("<item>")[0]).not.toContain("<link>")
  })

  test("the description defaults to site.description, then to the title", async () => {
    expect(
      await body({ title: "T", items: [] }, { site: { url: "https://example.com", description: "About us" } }),
    ).toContain("<description>About us</description>")
    expect(await body({ title: "T", items: [] })).toContain("<description>T</description>")
  })

  test("a date that is not a date throws", async () => {
    expect(await failure({ title: "T", items: [{ title: "A", link: "https://x.example/a", published: "soon" }] })).toBe(
      coded("HAMUR_E2347", 'feed: item "A" published "soon" is not a date'),
    )
    expect(await failure({ title: "T", items: [{ title: "A", link: "https://x.example/a", updated: "later" }] })).toBe(
      coded("HAMUR_E2347", 'feed: item "A" updated "later" is not a date'),
    )
    expect(await failure({ title: "T", updated: "never", items: [] })).toBe(
      coded("HAMUR_E2347", 'feed: updated "never" is not a date'),
    )
  })
})

describe("static output", () => {
  test("a param-less feed route is written as a file on the static preset without a prerender.routes line", async () => {
    const created = await createApp(
      {
        "app/pages/index.ts": `export default () => "<h1>home</h1>";`,
        "server/index.ts": `export * from "./feed.ts";\n`,
        "server/feed.ts": `import { defineHandler, feed } from "hamur/server";\nexport const rss = defineHandler({ route: "/feed.xml", method: "GET", raw: true, handler: feed(() => ({ title: "Blog", items: [{ title: "A", link: "/a", published: "2026-11-01" }] })) });\n`,
      },
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "static", site: { url: "https://example.com" } }));`,
    )
    apps.push(created)
    await build(await createContext({ rootDir: created.root }))
    const text = await Bun.file(join(created.root, ".output/public/feed.xml")).text()
    expect(text).toStartWith('<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0"')
    expect(text).toContain("<link>https://example.com/a</link>")
  }, 60_000)
})
