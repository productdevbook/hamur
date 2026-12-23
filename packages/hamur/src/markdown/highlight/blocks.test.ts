import { expect, test } from "bun:test"
import { renderMarkdownAst } from "../render.ts"
import { parseMarkdown, parseMarkdownWith } from "../parse.ts"
import type { HighlightBlock } from "./blocks.ts"
import type { MdNode } from "../ast.ts"

const SOURCE = "```ts [file.ts] {1,3-4}\na\nb\nc\nd\n```\n"

test("fence meta gives language, filename, highlights and meta on the pre node", async () => {
  const { ast } = await parseMarkdown(SOURCE, { highlight: false })
  expect(ast).toEqual([
    "root",
    {},
    [
      "pre",
      { language: "ts", filename: "file.ts", highlights: [1, 3, 4], meta: "[file.ts] {1,3-4}" },
      ["code", {}, "a\nb\nc\nd\n"],
    ],
  ])
  expect((await parseMarkdown("``` {2-3,1} [x.ts]\nx\ny\nz\n```\n", { highlight: false })).ast[2]).toEqual([
    "pre",
    { filename: "x.ts", highlights: [1, 2, 3], meta: "{2-3,1} [x.ts]" },
    ["code", {}, "x\ny\nz\n"],
  ])
})

test("a file name keeps the brackets of its route params", async () => {
  const filenameOf = async (meta: string) =>
    (
      (await parseMarkdown(`\`\`\`tsx ${meta}\nx\n\`\`\`\n`, { highlight: false })).ast[2] as [
        string,
        { filename?: string },
      ]
    )[1].filename
  expect(await filenameOf("[app/pages/[city].tsx]")).toBe("app/pages/[city].tsx")
  expect(await filenameOf("[[city].tsx] {1}")).toBe("[city].tsx")
  expect(await filenameOf("{1} [docs/[[...path]].tsx]")).toBe("docs/[[...path]].tsx")
  expect(await filenameOf("[[a]/[b].tsx] [other]")).toBe("[a]/[b].tsx")
  expect(await filenameOf("[a[b.ts]")).toBe("a[b.ts")
  expect(await filenameOf("[a.ts")).toBeUndefined()
})

test("a line list that is not numbers and ranges fails with the fence's line", async () => {
  await expect(parseMarkdown("text\n\n```ts {1,a}\nx\n```\n", { file: "post.md" })).rejects.toThrow(
    'post.md:3: HAMUR_E1324 fence {1,a}: a line list holds numbers and ranges (got "a")',
  )
  await expect(parseMarkdown("```ts {3-1}\nx\n```\n", { file: "post.md" })).rejects.toThrow(
    'post.md:1: HAMUR_E1324 fence {3-1}: a line list holds numbers and ranges (got "3-1")',
  )
})

test("the tokenizer colours a known language by default and marks highlighted lines", async () => {
  const { ast } = await parseMarkdown("```ts {2}\nlet a\nb\n```\n")
  expect(ast[2]).toEqual([
    "pre",
    { language: "ts", highlights: [2], meta: "{2}" },
    [
      "code",
      {},
      [
        "span",
        { class: "line" },
        ["span", { class: "tok-keyword" }, "let"],
        " ",
        ["span", { class: "tok-variable" }, "a"],
      ],
      "\n",
      ["span", { class: "line line-highlight" }, "b"],
      "\n",
    ],
  ])
  expect(renderMarkdownAst(ast)).toBe(
    '<pre><code class="language-ts"><span class="line"><span class="tok-keyword">let</span> <span class="tok-variable">a</span></span>\n<span class="line line-highlight">b</span>\n</code></pre>',
  )
})

test("another language keeps its text and its language class", async () => {
  const { ast } = await parseMarkdown("```cobol\nx = 1\n```\n")
  expect(ast[2]).toEqual(["pre", { language: "cobol" }, ["code", {}, "x = 1\n"]])
  expect(renderMarkdownAst(ast)).toBe('<pre><code class="language-cobol">x = 1\n</code></pre>')
})

test("markdown.highlight false, langs and excludeLangs pick what the tokenizer colours", async () => {
  const plain: MdNode = ["code", {}, "x\n"]
  expect((await parseMarkdown("```ts\nx\n```\n", { highlight: false })).ast[2]).toEqual([
    "pre",
    { language: "ts" },
    plain,
  ])
  expect((await parseMarkdown("```ts\nx\n```\n", { highlight: { langs: ["js"] } })).ast[2]).toEqual([
    "pre",
    { language: "ts" },
    plain,
  ])
  expect((await parseMarkdown("```ts\nx\n```\n", { highlight: { excludeLangs: ["typescript"] } })).ast[2]).toEqual([
    "pre",
    { language: "ts" },
    plain,
  ])
  expect((await parseMarkdown("```js\nx\n```\n", { highlight: { langs: ["javascript"] } })).ast[2]).toEqual([
    "pre",
    { language: "js" },
    ["code", {}, ["span", { class: "line" }, "x"], "\n"],
  ])
})

test("the hook gets the block and its result is in the AST: a node, HTML, or undefined for the tokenizer", async () => {
  const seen: HighlightBlock[] = []
  const results: unknown[] = [["span", { class: "mine" }, "a"], "<b>c</b>", undefined]
  const source = "```ts [x.ts] {1}\na\n```\n\n```css\nc\n```\n\n```js\nlet\n```\n"
  const { ast } = await parseMarkdownWith("app", source, { file: "post.md" }, undefined, (block) => {
    seen.push(block)
    return results[seen.length - 1] as never
  })
  expect(seen).toEqual([
    { code: "a\n", language: "ts", meta: "[x.ts] {1}", filename: "x.ts", highlights: [1], file: "post.md" },
    { code: "c\n", language: "css", meta: "", highlights: [], file: "post.md" },
    { code: "let\n", language: "js", meta: "", highlights: [], file: "post.md" },
  ])
  expect(ast.slice(2)).toEqual([
    [
      "pre",
      { language: "ts", filename: "x.ts", highlights: [1], meta: "[x.ts] {1}" },
      ["code", {}, ["span", { class: "mine" }, "a"]],
    ],
    ["pre", { language: "css" }, ["code", {}, ["html", { text: "c\n" }, "<b>c</b>"]]],
    [
      "pre",
      { language: "js" },
      ["code", {}, ["span", { class: "line" }, ["span", { class: "tok-keyword" }, "let"]], "\n"],
    ],
  ])
})

test("a hook that throws or returns another type fails with the fence's line", async () => {
  const source = "# T\n\n```ts\na\n```\n"
  await expect(
    parseMarkdownWith("app", source, { file: "post.md" }, undefined, () => {
      throw new Error("boom")
    }),
  ).rejects.toThrow("post.md:3: markdown:highlight failed: boom")
  await expect(parseMarkdownWith("app", source, { file: "post.md" }, undefined, () => 42 as never)).rejects.toThrow(
    "post.md:3: HAMUR_E1318 markdown:highlight returned number; return a Markdown AST node, an HTML string or undefined",
  )
})

test("a highlighted line beyond the block is a warning and is ignored", async () => {
  const warnings: string[] = []
  const { ast } = await parseMarkdownWith(
    "app",
    "```ts {1,9}\na\n```\n",
    { file: "post.md" },
    { remark: [], rehype: [], warn: (message) => warnings.push(message) },
  )
  expect(warnings).toEqual(["post.md:1: fence {1,9}: the block has 1 lines"])
  expect(ast[2]).toEqual([
    "pre",
    { language: "ts", highlights: [1, 9], meta: "{1,9}" },
    ["code", {}, ["span", { class: "line line-highlight" }, "a"], "\n"],
  ])
})

test("five thousand repeated line ranges over a long block take time for the lines, not for the ranges", async () => {
  const meta = `{${Array(5000).fill("1-99999").join(",")},3,2}`
  const start = performance.now()
  const { ast } = await parseMarkdown(`\`\`\` ${meta}\n${"x\n".repeat(100_000)}\`\`\`\n`, { highlight: false })
  // real clock: finishing in linear time is the behaviour under test; a quadratic expansion of the ranges would not finish in the bound
  expect(performance.now() - start).toBeLessThan(1000)
  const highlights = (ast[2] as [string, { highlights: number[] }])[1].highlights
  expect(highlights).toHaveLength(99_999)
  expect(highlights.slice(0, 3)).toEqual([1, 2, 3])
})

test("a line range holds at most one line more than the block, so a short list never grows into thousands of lines", async () => {
  const warnings: string[] = []
  const { ast } = await parseMarkdownWith(
    "app",
    "```ts {2-99999}\na\nb\n```\n",
    { file: "post.md" },
    { remark: [], rehype: [], warn: (message) => warnings.push(message) },
  )
  expect(warnings).toEqual(["post.md:1: fence {2-99999}: the block has 2 lines"])
  expect((ast[2] as [string, Record<string, unknown>])[1]).toEqual({
    language: "ts",
    highlights: [2, 3, 4],
    meta: "{2-99999}",
  })
})

const WHOLE =
  '<pre class="shiki nord" style="background:#fff;--x:&quot;a&quot;" tabindex="0"><code class="language-ts"><span class="line">a &lt; b</span></code></pre>'

test("an HTML string that is one pre replaces the block's pre, its attributes become props, and the source stays its text", async () => {
  const { ast } = await parseMarkdownWith(
    "app",
    "```ts [x.ts] {1}\na < b\n```\n",
    { file: "post.md" },
    undefined,
    () => `\n  ${WHOLE}\n`,
  )
  expect(ast.slice(2)).toEqual([
    [
      "pre",
      {
        language: "ts",
        filename: "x.ts",
        highlights: [1],
        meta: "[x.ts] {1}",
        class: "shiki nord",
        style: 'background:#fff;--x:"a"',
        tabindex: "0",
      },
      ["code", { class: "language-ts" }, ["html", { text: "a < b\n" }, '<span class="line">a &lt; b</span>']],
    ],
  ])
})

test("an HTML string pre without a code keeps its content as the html child of code", async () => {
  const { ast } = await parseMarkdownWith(
    "app",
    "```ts\na\n```\n",
    {},
    undefined,
    () => '<pre class="x"><b>a</b></pre>',
  )
  expect(ast[2]).toEqual(["pre", { language: "ts", class: "x" }, ["code", {}, ["html", { text: "a\n" }, "<b>a</b>"]]])
})

test("an HTML string that is more than one pre, or has text around it, goes inside code as before", async () => {
  for (const html of ["<pre>a</pre><pre>b</pre>", "x<pre>a</pre>", "<pre>a</pre>x", "<pre>a"]) {
    const { ast } = await parseMarkdownWith("app", "```ts\na\n```\n", {}, undefined, () => html)
    expect(ast[2]).toEqual(["pre", { language: "ts" }, ["code", {}, ["html", { text: "a\n" }, html]]])
  }
})

test("a pre element or a root with one pre from the hook replaces the block's pre, and the result's props win", async () => {
  const code = ["code", {}, ["span", { class: "line" }, "a"]]
  const pre = ["pre", { class: "shiki", style: "color:red", language: "text" }, code]
  for (const result of [pre, ["root", {}, pre], ["root", {}, "\n", pre, "\n"]]) {
    const { ast } = await parseMarkdownWith("app", "```ts {1}\na\n```\n", {}, undefined, () => result as never)
    expect(ast[2]).toEqual([
      "pre",
      { language: "text", highlights: [1], meta: "{1}", class: "shiki", style: "color:red" },
      ["code", {}, ["span", { class: "line" }, "a"]],
    ])
  }
})

test("a root with a pre and more, or a node that is not a pre, goes inside code as before", async () => {
  const rest: unknown[] = [
    ["pre", {}, ["code", {}, "a"]],
    ["p", {}, "b"],
  ]
  const { ast } = await parseMarkdownWith("app", "```ts\na\n```\n", {}, undefined, () => ["root", {}, ...rest] as never)
  expect(ast[2]).toEqual(["pre", { language: "ts" }, ["code", {}, ...(rest as never[])]])
})

test("a pre string with more after its code stays whole inside code, and one with several code elements is refused", async () => {
  const html = '<pre class="x"><code>a</code><button>Copy</button></pre>'
  const { ast } = await parseMarkdownWith("app", "```ts\na\n```\n", {}, undefined, () => html)
  expect(ast[2]).toEqual([
    "pre",
    { language: "ts", class: "x" },
    ["code", {}, ["html", { text: "a\n" }, "<code>a</code><button>Copy</button>"]],
  ])
  await expect(
    parseMarkdownWith(
      "app",
      "```ts\na\n```\n",
      { file: "post.md" },
      undefined,
      () => "<pre><code>a</code>\n<code>b</code></pre>",
    ),
  ).rejects.toThrow("post.md:1: HAMUR_E1496 markdown:highlight returned a pre without one code child")
})

test("language-<lang> stays beside a class the hook's code has", async () => {
  for (const result of ['<pre><code class="hljs">a</code></pre>', ["pre", {}, ["code", { class: "hljs" }, "a"]]]) {
    const { ast } = await parseMarkdownWith("app", "```ts\na\n```\n", {}, undefined, () => result as never)
    expect((ast[2] as [string, unknown, [string, { class: string }]])[2][1].class).toBe("language-ts hljs")
  }
})

test("a pre from the hook that holds anything but one code fails with the fence's line", async () => {
  const source = "# T\n\n```ts\na\n```\n"
  const message =
    'post.md:3: HAMUR_E1496 markdown:highlight returned a pre without one code child; return ["pre", props, ["code", props, …]]'
  for (const result of [
    ["pre", {}],
    ["pre", {}, "a"],
    ["pre", {}, ["code", {}, "a"], ["code", {}, "b"]],
    ["root", {}, ["pre", {}, ["span", {}, "a"]]],
  ])
    await expect(
      parseMarkdownWith("app", source, { file: "post.md" }, undefined, () => result as never),
    ).rejects.toThrow(message)
})
