import { expect, test } from "bun:test"
import type { MdNode } from "./ast.ts"
import { parseMarkdown } from "./parse.ts"

const fixture = (name: string): Promise<string> => Bun.file(`${import.meta.dir}/fixtures/${name}`).text()

test("a fixed Markdown file gives a fixed document", async () => {
  const document = await parseMarkdown(await fixture("post.md"), { file: "post.md", wikiLinks: true })
  expect(JSON.parse(JSON.stringify(document))).toEqual(JSON.parse(await fixture("post.json")))
})

test("markdown.toc.depth picks the depths and nests each under the nearest shallower one", async () => {
  const { toc } = await parseMarkdown(await fixture("post.md"), { toc: { depth: [3, 4] } })
  expect(toc).toEqual([
    { id: "install", text: "Install", depth: 3, children: [] },
    { id: "install-1", text: "Install", depth: 3, children: [{ id: "deep", text: "Deep", depth: 4, children: [] }] },
  ])
  expect((await parseMarkdown("## A\n\n#### B\n\n### C\n", { toc: { depth: [2, 4] } })).toc).toEqual([
    {
      id: "a",
      text: "A",
      depth: 2,
      children: [
        { id: "b", text: "B", depth: 4, children: [] },
        { id: "c", text: "C", depth: 3, children: [] },
      ],
    },
  ])
  expect((await parseMarkdown("## A\n", { toc: false })).toc).toEqual([])
})

test("the excerpt is the root before <!--more-->, which leaves the AST; without it there is none", async () => {
  const html = await parseMarkdown("One\n\n<!--more-->\n\nTwo\n", { html: true })
  expect(html.excerpt).toEqual(["root", {}, ["p", {}, "One"]])
  expect(html.ast).toEqual(["root", {}, ["p", {}, "One"], ["p", {}, "Two"]])
})

test("without a marker the excerpt is the first root paragraph, and none without a paragraph", async () => {
  expect((await parseMarkdown("# T\n\nOne\n\nTwo\n")).excerpt).toEqual(["root", {}, ["p", {}, "One"]])
  expect((await parseMarkdown("# T\n\n- a\n")).excerpt).toBeUndefined()
})

const words = (count: number): string => Array.from({ length: count }, (_, i) => `w${i}`).join(" ")

test("readingTime is the words outside code blocks over wordsPerMinute, rounded up, at least 1", async () => {
  const source = `# Title\n\n${words(199)}\n\n<!--more-->\n\n${words(200)}\n`
  const document = await parseMarkdown(source)
  expect(document.readingTime).toBe(2)
  expect(document.excerpt).toEqual(["root", {}, ["h1", { id: "title" }, "Title"], ["p", {}, words(199)]])
  expect((await parseMarkdown(source, { wordsPerMinute: 100 })).readingTime).toBe(4)
  expect((await parseMarkdown("")).readingTime).toBe(1)
  expect((await parseMarkdown(`a b\n\n\`\`\`\n${words(1000)}\n\`\`\`\n`)).readingTime).toBe(1)
  expect((await parseMarkdown(`${words(200)}\n\n\`\`\`\n${words(1000)}\n\`\`\`\n`)).readingTime).toBe(1)
  expect((await parseMarkdown(`${words(201)}\n`)).readingTime).toBe(2)
})

test("markdown.html false reads raw HTML as text, true keeps html nodes", async () => {
  expect((await parseMarkdown("<div>x</div>\n")).ast).toEqual(["root", {}, ["p", {}, "<div>x</div>"]])
  expect((await parseMarkdown("<div>x</div>\n", { html: true })).ast).toEqual([
    "root",
    {},
    ["html", {}, "<div>x</div>\n"],
  ])
})

test("title is the frontmatter title, else the first h1 unless contentHeading is false", async () => {
  expect((await parseMarkdown("# Top `x`\n\n# Second\n")).title).toBe("Top x")
  expect((await parseMarkdown("# Top\n", { contentHeading: false })).title).toBeUndefined()
  expect((await parseMarkdown("---\ntitle: Front\n---\n# Top\n")).title).toBe("Front")
})

test("a fence keeps its language, file name, highlighted lines and meta; text skips code", async () => {
  const document = await parseMarkdown("```js\nlet a\n```\n\n~~~~ {2} [x.ts]\nb\n~~~~\n\n```\n```\n", {
    highlight: false,
  })
  expect(document.ast).toEqual([
    "root",
    {},
    ["pre", { language: "js" }, ["code", {}, "let a\n"]],
    ["pre", { filename: "x.ts", highlights: [2], meta: "{2} [x.ts]" }, ["code", {}, "b\n"]],
    ["pre", {}, ["code", {}]],
  ])
  expect(document.text).toBe("")
})

test("GFM autolinks get their scheme", async () => {
  expect((await parseMarkdown("a@b.co and https://c.d\n")).ast).toEqual([
    "root",
    {},
    ["p", {}, ["a", { href: "mailto:a@b.co" }, "a@b.co"], " and ", ["a", { href: "https://c.d" }, "https://c.d"]],
  ])
})

const linked = (url: string, href = url): MdNode => ["a", { href }, url]
const AFTER: MdNode = ["p", {}, "After."]

test("a bare URL ends before the marks that close an emphasis, and what follows stays", async () => {
  const bold = (url: string, href?: string): MdNode => ["strong", {}, linked(url, href)]
  const cases: Array<[source: string, block: MdNode]> = [
    ["See **https://a.dev/x** now.", ["p", {}, "See ", bold("https://a.dev/x"), " now."]],
    ["__https://a.dev/x__ now", ["p", {}, bold("https://a.dev/x"), " now"]],
    ["~~https://a.dev~~ now", ["p", {}, ["del", {}, linked("https://a.dev")], " now"]],
    ["**www.a.dev** now", ["p", {}, bold("www.a.dev", "http://www.a.dev"), " now"]],
    ["**me@a.dev** now", ["p", {}, bold("me@a.dev", "mailto:me@a.dev"), " now"]],
    ["**(see https://a.dev/x)** now", ["p", {}, ["strong", {}, "(see ", linked("https://a.dev/x"), ")"], " now"]],
    ["# **https://a.dev**", ["h1", { id: "httpsadev" }, bold("https://a.dev")]],
    ["- **https://a.dev**\n- b", ["ul", {}, ["li", {}, bold("https://a.dev")], ["li", {}, "b"]]],
    [
      "| a |\n|---|\n| **https://a.dev** |",
      [
        "table",
        {},
        ["thead", {}, ["tr", {}, ["th", {}, "a"]]],
        ["tbody", {}, ["tr", {}, ["td", {}, bold("https://a.dev")]]],
      ],
    ],
    ["[**https://a.dev/x**](/y) now", ["p", {}, ["a", { href: "/y" }, ["strong", {}, "https://a.dev/x"]], " now"]],
  ]
  for (const [source, block] of cases)
    expect((await parseMarkdown(`${source}\n\nAfter.\n`)).ast).toEqual(["root", {}, block, AFTER])
})

test("a URL that Bun does not link between two marks keeps the text after it", async () => {
  expect((await parseMarkdown("**https://a.dev/x_(y)** now\n\nAfter.\n")).ast).toEqual([
    "root",
    {},
    ["p", {}, ["strong", {}, "https://a.dev/x_(y)"], " now"],
    AFTER,
  ])
})

test("the marks at the end of a link's destination are its own", async () => {
  expect((await parseMarkdown("[a](https://a.dev/x__) [r]\n\n[r]: https://a.dev/y_\n")).ast).toEqual([
    "root",
    {},
    ["p", {}, ["a", { href: "https://a.dev/x__" }, "a"], " ", ["a", { href: "https://a.dev/y_" }, "r"]],
  ])
})

test("an address with _ is one link, and autolinks links only the kinds it names", async () => {
  expect((await parseMarkdown("a_b@c.dev\n")).ast).toEqual([
    "root",
    {},
    ["p", {}, linked("a_b@c.dev", "mailto:a_b@c.dev")],
  ])
  const source = "**https://a.dev/x** **www.a.dev** now\n"
  expect((await parseMarkdown(source, { autolinks: false })).ast).toEqual([
    "root",
    {},
    ["p", {}, ["strong", {}, "https://a.dev/x"], " ", ["strong", {}, "www.a.dev"], " now"],
  ])
  expect((await parseMarkdown(source, { autolinks: { www: true } })).ast).toEqual([
    "root",
    {},
    ["p", {}, ["strong", {}, "https://a.dev/x"], " ", ["strong", {}, linked("www.a.dev", "http://www.a.dev")], " now"],
  ])
})

test("an address with more than one _ is one link, bare and in <>, or no link at all", async () => {
  const address = linked("john_van_dyke@example.com", "mailto:john_van_dyke@example.com")
  const cases: Array<[source: string, ...nodes: MdNode[]]> = [
    ["Mail <john_van_dyke@example.com> or call.", "Mail ", address, " or call."],
    ["Mail john_van_dyke@example.com or call.", "Mail ", address, " or call."],
    ["**john_van_dyke@example.com** b", ["strong", {}, address], " b"],
    ["@user_na_me@mastodon.social", "@user_na_me@mastodon.social"],
    ['"john_van_dyke@example.com"', '"john_van_dyke@example.com"'],
  ]
  for (const [source, ...nodes] of cases)
    expect((await parseMarkdown(`${source}\n`)).ast).toEqual(["root", {}, ["p", {}, ...nodes]])
})

test("the marks around a URL close before what touches them", async () => {
  const url = linked("https://a.dev/x")
  for (const [source, ...nodes] of [
    ["**https://a.dev/x**s b", ["strong", {}, url], "s b"],
    ["*https://a.dev/x*?q=1 b", ["em", {}, url], "?q=1 b"],
    ["~~https://a.dev/x~~s b", ["del", {}, url], "s b"],
    ["https://a.dev/x*y b", linked("https://a.dev/x*y"), " b"],
  ] as Array<[string, ...MdNode[]]>)
    expect((await parseMarkdown(`${source}\n\nAfter.\n`)).ast).toEqual(["root", {}, ["p", {}, ...nodes], AFTER])
})

test("code and HTML left open in a list item or a quote get no line that is not written", async () => {
  const pre: MdNode = ["pre", { language: "text" }, ["code", {}, "npm i\n"]]
  for (const end of ["", "\n"]) {
    expect((await parseMarkdown(`- \`\`\`text\n  npm i${end}`)).ast).toEqual(["root", {}, ["ul", {}, ["li", {}, pre]]])
    expect((await parseMarkdown(`> \`\`\`text\n> npm i${end}`)).ast).toEqual(["root", {}, ["blockquote", {}, pre]])
  }
  expect((await parseMarkdown("- ```text\n  npm i\n\n::card\nb\n::\n")).ast.slice(2, 3)).toEqual([
    ["ul", {}, ["li", {}, pre]],
  ])
  const { ast } = await parseMarkdown("- <!-- open\n  a\n", { html: true })
  expect(JSON.stringify(ast)).not.toContain("\\n\\n")
})

test("a document that ends in an open fence or HTML block ends as it is written", async () => {
  const { ast } = await parseMarkdown("**https://a.dev**\n\n```text\nopen")
  expect(ast.slice(2)).toEqual([
    ["p", {}, ["strong", {}, linked("https://a.dev")]],
    ["pre", { language: "text" }, ["code", {}, "open\n"]],
  ])
  expect(JSON.stringify((await parseMarkdown("a\n\n<!-- open", { html: true })).ast)).not.toContain("\uFDD1")
})

test("invalid frontmatter YAML fails with the file and the line in the file", async () => {
  const source = "---\ntitle: x\ntags: [a\nnext: 1\n---\nBody\n"
  await expect(parseMarkdown(source, { file: "post.md" })).rejects.toThrow(/^post\.md:3: HAMUR_E1301 frontmatter: \S/)
})

test("invalid YAML after a multi-line list names its own line", async () => {
  const yaml = [
    ...Array.from({ length: 120 }, (_, i) => `k${i}: 1`),
    "tags: [",
    ...Array.from({ length: 8 }, (_, i) => `  t${i},`),
    "]",
    ...Array.from({ length: 119 }, (_, i) => `m${i}: 1`),
    "bad: [x",
  ]
  await expect(parseMarkdown(`---\n${yaml.join("\n")}\n---\nBody\n`, { file: "post.md" })).rejects.toThrow(
    /^post\.md:251: HAMUR_E1301 frontmatter: \S/,
  )
})

test("invalid YAML in a frontmatter too long to search line by line names the file alone, at once", async () => {
  const source = `---\ntitle: x\ntags: [a\n${"k: 1\n".repeat(20_000)}---\nBody\n`
  const start = performance.now()
  await expect(parseMarkdown(source, { file: "post.md" })).rejects.toThrow(/^post\.md: HAMUR_E1301 frontmatter: \S/)
  // real clock: refusing at once instead of searching line by line is the behaviour under test; a line-by-line search would not finish in the bound
  expect(performance.now() - start).toBeLessThan(1000)
})

test("frontmatter that is not a mapping, not closed, or cyclic fails", async () => {
  await expect(parseMarkdown("---\n- a\n---\n", { file: "post.md" })).rejects.toThrow(
    "post.md:1: HAMUR_E1317 frontmatter must be a mapping (got array)",
  )
  await expect(parseMarkdown("---\ntitle: x\n", { file: "post.md" })).rejects.toThrow(
    "post.md:1: HAMUR_E1317 frontmatter is not closed by a --- line",
  )
  await expect(parseMarkdown("---\na: &a [*a]\n---\n", { file: "post.md" })).rejects.toThrow(
    "post.md:2: HAMUR_E1317 frontmatter has the alias *a, which makes a cycle; the value must be JSON",
  )
  expect((await parseMarkdown("---\n---\nx\n")).frontmatter).toEqual({})
})

/** Each line is a list of ten aliases to the one before, so `levels` lines stand for ten to the power of `levels` values. */
const bomb = (levels: number): string =>
  [
    "a0: &a0 [xxxxxxxxxx]",
    ...Array.from({ length: levels }, (_, i) => `a${i + 1}: &a${i + 1} [${`*a${i}, `.repeat(10)}]`),
  ].join("\n")

test("YAML aliases that can stand for over 1,000,000 characters fail with the line, in the frontmatter and in props", async () => {
  await expect(parseMarkdown(`---\n${bomb(30)}\n---\n`, { file: "post.md" })).rejects.toThrow(
    "post.md:5: HAMUR_E1317 frontmatter has aliases that can stand for over 1,000,000 characters",
  )
  await expect(parseMarkdown(`::card\n---\n${bomb(30)}\n---\n::\n`, { file: "post.md" })).rejects.toThrow(
    "post.md:6: HAMUR_E1323 ::card props have aliases that can stand for over 1,000,000 characters",
  )
  const text = `a: &a "${"x".repeat(50_000)}"\nb: [${"*a, ".repeat(500)}]`
  await expect(parseMarkdown(`---\n${text}\n---\n`, { file: "post.md" })).rejects.toThrow(
    "post.md:3: HAMUR_E1317 frontmatter has aliases that can stand for over 1,000,000 characters",
  )
})

test("the components of a document share what its aliases may expand to", async () => {
  const card = `::card\n---\n${bomb(2)}\n---\n::\n`
  expect((await parseMarkdown(card)).ast).toHaveLength(3)
  await expect(parseMarkdown(card.repeat(30))).rejects.toThrow(
    "::card props have aliases that can stand for over 1,000,000 characters",
  )
})

test("an alias that makes a cycle and props nested too deep fail with the line", async () => {
  await expect(parseMarkdown("::card\n---\nt: 1\na: &a [*a]\n---\n::\n", { file: "post.md" })).rejects.toThrow(
    "post.md:4: HAMUR_E1323 ::card props have the alias *a, which makes a cycle; the value must be JSON",
  )
  const deep = `${"[".repeat(1500)}${"]".repeat(1500)}`
  await expect(parseMarkdown(`a\n\n::card{:items='${deep}'}\n::\n`, { file: "post.md" })).rejects.toThrow(
    "post.md:3: HAMUR_E1322 Markdown: :items nests more than 1000 levels deep",
  )
})

test("a document may share a value with anchors as often as it likes", async () => {
  const yaml = `me: &me { name: Ada, links: [/a, /b] }\nbase: &base\n  x: 1\npost:\n  <<: *base\n  y: 2\nby: [${"*me, ".repeat(100)}]`
  const { frontmatter } = await parseMarkdown(`---\n${yaml}\n---\n`)
  expect(frontmatter.post).toEqual({ x: 1, y: 2 })
  expect(frontmatter.by).toHaveLength(100)
})

test.each<[("markdown" | "YAML")[], string]>([
  [["markdown", "YAML"], "Bun.markdown and Bun.YAML"],
  [["markdown"], "Bun.markdown"],
  [["YAML"], "Bun.YAML"],
])("parseMarkdown without Bun's %p names what is missing and the runtime", async (absent, missing) => {
  const runtime = Bun as { markdown?: unknown; YAML?: unknown }
  const kept = { markdown: runtime.markdown, YAML: runtime.YAML }
  for (const name of absent) runtime[name] = undefined
  try {
    await expect(parseMarkdown("# x")).rejects.toThrow(
      `HAMUR_E1320 parseMarkdown needs ${missing}, which this runtime does not have: Bun ${Bun.version} (${Bun.revision})`,
    )
  } finally {
    Object.assign(runtime, kept)
  }
})

test("externalLinks adds target and rel to absolute links of another origin than siteUrl", async () => {
  const source = "[a](https://other.dev/x) [b](https://example.com/y) [c](/z) [d](#h) [e](./f) [m](mailto:a@b.co)\n"
  const { ast } = await parseMarkdown(source, { externalLinks: {}, siteUrl: "https://example.com" })
  const links = (ast[2] as unknown[]).slice(2).filter((node) => Array.isArray(node)) as [
    string,
    Record<string, unknown>,
  ][]
  expect(links.map(([, props]) => props)).toEqual([
    { href: "https://other.dev/x", target: "_blank", rel: "noopener noreferrer" },
    { href: "https://example.com/y" },
    { href: "/z" },
    { href: "#h" },
    { href: "./f" },
    { href: "mailto:a@b.co" },
  ])
})

test("without siteUrl every absolute http(s) link is external, and target and rel are the options'", async () => {
  const { ast } = await parseMarkdown("[a](https://example.com/y)\n", {
    externalLinks: { target: "_top", rel: ["nofollow"] },
  })
  expect((ast[2] as [string, unknown, [string, Record<string, unknown>]])[2][1]).toEqual({
    href: "https://example.com/y",
    target: "_top",
    rel: "nofollow",
  })
  const none = await parseMarkdown("[a](https://example.com/y)\n", { externalLinks: { rel: [] } })
  expect((none.ast[2] as [string, unknown, [string, Record<string, unknown>]])[2][1]).toEqual({
    href: "https://example.com/y",
    target: "_blank",
  })
})

test("externalLinks false leaves links as written", async () => {
  const { ast } = await parseMarkdown("[a](https://example.com/y)\n", { externalLinks: false })
  expect((ast[2] as [string, unknown, [string, Record<string, unknown>]])[2][1]).toEqual({
    href: "https://example.com/y",
  })
})

test("Markdown nested deeper than the AST can be read is an error that names the file, not a stack overflow", async () => {
  await expect(parseMarkdown(`${"- ".repeat(3000)}a`, { file: "post.md" })).rejects.toThrow(
    "post.md:1: HAMUR_E1300 Markdown nests more than 1000 elements deep; see https://server.hamur.dev/errors/HAMUR_E1300",
  )
  await expect(parseMarkdown(`${"> ".repeat(1001)}a`)).rejects.toThrow("Markdown nests more than 1000 elements deep")
  await expect(parseMarkdown(`a\n\n${"- > ".repeat(400)}a`, { file: "post.md" })).rejects.toThrow(
    "post.md:3: HAMUR_E1300",
  )
  expect((await parseMarkdown(`${"> ".repeat(400)}a`)).ast.length).toBe(3)
  expect((await parseMarkdown(`${"- ".repeat(3000)}-`)).ast).toEqual(["root", {}, ["hr", {}]])
})
