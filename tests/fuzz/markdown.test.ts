import { DiagnosticError } from "../../packages/hamur/src/shared/diagnostic-link.ts"
import { parseMarkdown, renderMarkdownAst, type ParseMarkdownOptions } from "../../packages/hamur/src/markdown/index.ts"
import { MARKDOWN_TAGS } from "../../packages/hamur/src/markdown/nodes.ts"
import { DEFAULT_LINK_PROTOCOLS, linkScheme } from "../../packages/hamur/src/shared/url.ts"
import { fuzz, type Random } from "../utils/fuzz.ts"

interface Input {
  source: string
  options: ParseMarkdownOptions
}

const INLINE = [
  "a",
  "Hello world",
  " ",
  " ",
  "*",
  "**",
  "_",
  "__",
  "~~",
  "`",
  "``",
  "[",
  "]",
  "(",
  ")",
  "![",
  "{",
  "}",
  "<",
  ">",
  '"',
  "'",
  "\\",
  "&amp;",
  "&copy;",
  "&#0;",
  "&#x110000;",
  "&#106;avascript:",
  "&nosuch;",
  "[text](https://example.com 'title')",
  "[x](javascript:alert(1))",
  "[x](JaVaScRiPt:alert(1))",
  "[x](java\tscript:x)",
  "[x](&#106;avascript:x)",
  "[x](<javascript:x>)",
  "[x](data:text/html,<b>)",
  "[x](/path?q=1#h)",
  "[x](//evil.example)",
  "![alt](img.png)",
  "![alt](javascript:x)",
  "<https://example.com>",
  "<javascript:alert(1)>",
  "www.example.com",
  "a@b.co",
  "<script>alert(1)</script>",
  '<img src=x onerror="alert(1)">',
  "<a href=javascript:x>",
  "<!--more-->",
  "{{ $doc.title }}",
  "{{ $doc.a.b }}",
  ':badge[label]{type="x"}',
  ":badge",
  ':my-el{onclick="x" href="javascript:x" style="x" data-a="1"}',
  ':x-y[t]{src="javascript:x" srcset="javascript:x 1x, a.png 2x"}',
  '[span]{.c #i key="v"}',
  "[span]{onmouseover=x}",
  "{.c}",
  "$x$",
  "$$",
  "[[wiki]]",
  "|",
  " ",
  "\0",
  "﷐",
  "é漢😀",
  "\ud800",
]
const BLOCK = [
  "",
  "",
  "",
  "# ",
  "## ",
  "###### ",
  "> ",
  "> > ",
  "- ",
  "1. ",
  "- [ ] ",
  "- [x] ",
  "    ",
  "  ",
  "| ",
  "|---|:-:|",
  "---",
  "***",
  "===",
  "[ref]: https://example.com 'title'",
  "[ref]: javascript:x",
  "<div>",
  "</div>",
  "<!-- c -->",
  "$$",
  "#slot",
  "#default",
]
const COMPONENTS = [
  "::alert",
  '::alert{type="warn"}',
  "::alert\n---\ntitle: x\n---",
  ":::card",
  '::my-card{href="javascript:x" onclick=x}',
  "::Alert",
  "::",
  ":::",
  "{% callout %}",
  '{% callout type="x" %}',
  "{% /callout %}",
  "::a{",
  "::b{#id .c d=1 e}",
]
const FENCES = ["```", "~~~", "````"]
const LANGUAGES = ["", "js", "ts", "tsx", "html", "vue", "css", "json", "bash", "yaml", "diff", "md", "graphql", "nope"]
const META = ["", " {1,3-4}", " [file.ts]", " {0}", " {99999-1}", " {1-99999}", " {a}", " [x] {2}"]
const YAML = [
  "title: x",
  "description: y",
  "a: [1, 2",
  "b: &x 1",
  "c: *x",
  "- list",
  "key: {a: 1}",
  "d: *nope",
  "e: !!binary aGk=",
]

function inline(random: Random): string {
  return random.string(INLINE, 8)
}

function block(random: Random): string {
  switch (random.int(0, 7)) {
    case 0:
      return random.pick(COMPONENTS)
    case 1: {
      const fence = random.pick(FENCES)
      const lines = random.array(3, () => random.string([..."a<>&\"'{}()=;\\/`$#*-+ \t", "</script>", "${x}", " "], 12))
      return [`${fence}${random.pick(LANGUAGES)}${random.pick(META)}`, ...lines, random.bool() ? fence : ""].join("\n")
    }
    default:
      return `${random.pick(BLOCK)}${inline(random)}`
  }
}

function nested(random: Random): string {
  const depth = random.int(1, 3000)
  const [open, close] = random.pick([
    ["> ", ""],
    ["- ", ""],
    ["[", "](x)"],
    ["*", "*"],
    ["::a\n", "\n::"],
    ["[s]{.a ", "}"],
    [":b[", "]"],
    ["<div>", "</div>"],
    ["`", ""],
  ] as const)
  return `${open.repeat(depth)}a${close.repeat(depth)}`
}

function mutate(random: Random, source: string): string {
  const at = random.int(0, source.length)
  switch (random.int(0, 3)) {
    case 0:
      return source.slice(0, at) + random.pick([...INLINE, "\n", "\r\n", "\n\n"]) + source.slice(at)
    case 1:
      return source.slice(0, at) + source.slice(random.int(at, source.length))
    case 2: {
      const end = random.int(at, Math.min(source.length, at + 60))
      return source.slice(0, end) + source.slice(at, end).repeat(random.int(1, 400)) + source.slice(end)
    }
    default:
      return source.slice(0, at) + random.pick(BLOCK) + source.slice(at)
  }
}

const TAG = /<(\/?)([^\s/>]+)((?:\s+[^\s=/>]+(?:="[^"]*")?)*)\s*\/?>/y
const ATTRIBUTE = /\s+([^\s=/>]+)(?:="([^"]*)")?/g
const CUSTOM_ELEMENT = /^[a-z][a-z\d._]*-[a-z\d._-]*$/
const TAGS = new Set([...MARKDOWN_TAGS, "input"])
const URL_ATTRIBUTES = new Set([
  "href",
  "src",
  "srcset",
  "xlink:href",
  "formaction",
  "action",
  "poster",
  "cite",
  "data",
  "ping",
  "background",
])
const ENTITIES: Record<string, string> = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'" }

/** Without `markdown.html`, every tag is one the renderer writes, with no handler, no style and no blocked URL scheme. */
function assertNoMarkup(html: string): void {
  for (let at = html.indexOf("<"); at !== -1; at = html.indexOf("<", TAG.lastIndex)) {
    TAG.lastIndex = at
    const tag = TAG.exec(html)
    if (!tag) throw new Error(`raw markup in the HTML: ${JSON.stringify(html.slice(at, at + 80))}`)
    if (!TAGS.has(tag[2]!) && !CUSTOM_ELEMENT.test(tag[2]!)) throw new Error(`the HTML has a <${tag[2]}> element`)
    for (const [, name, value] of tag[3]!.matchAll(ATTRIBUTE)) {
      if (!(/^[a-z][a-z0-9-]*$/.test(name!) || name === "xlink:href") || name!.startsWith("on") || name === "style")
        throw new Error(`<${tag[2]}> has the attribute ${name}`)
      if (value === undefined || !URL_ATTRIBUTES.has(name!)) continue
      const targets = name === "srcset" ? value.split(",").map((part) => part.trim().split(/\s+/)[0]!) : [value]
      for (const target of targets) {
        const scheme = linkScheme(target.replace(/&(?:amp|lt|gt|quot|#39);/g, (entity) => ENTITIES[entity]!))
        if (scheme !== undefined && !DEFAULT_LINK_PROTOCOLS.includes(scheme))
          throw new Error(`<${tag[2]} ${name}="${value}"> has the scheme ${scheme}`)
      }
    }
  }
}

fuzz("markdown", {
  generate(random): Input {
    const options: ParseMarkdownOptions = {}
    if (random.int(0, 3) === 0) options.html = true
    if (random.bool()) options.autolinks = random.bool()
    if (random.bool()) options.wikiLinks = true
    if (random.bool()) options.latexMath = true
    if (random.bool()) options.underline = true
    if (random.bool()) options.hardSoftBreaks = true
    if (random.bool()) options.headingLinks = random.pick(["prepend", "wrap"] as const)
    if (random.bool()) options.externalLinks = {}
    if (random.int(0, 9) === 0) return { source: nested(random), options }
    let source = random.array(8, block).join(random.pick(["\n", "\n\n", "\r\n"]))
    if (random.int(0, 4) === 0) source = `---\n${random.array(3, (r) => r.pick(YAML)).join("\n")}\n---\n${source}`
    for (let edits = random.int(0, 3); edits > 0; edits--) source = mutate(random, source)
    return { source, options }
  },
  async check({ source, options }: Input) {
    let document: Awaited<ReturnType<typeof parseMarkdown>>
    try {
      document = await parseMarkdown(source, { ...options, file: "post.md" })
    } catch (error) {
      // Every error parseMarkdown documents starts with the file it is given.
      const documented = error instanceof DiagnosticError || (error instanceof Error && error.constructor === Error)
      if (documented && error.message.startsWith("post.md:")) return
      throw error
    }
    const html = renderMarkdownAst(document.ast, { html: options.html === true })
    if (options.html !== true) assertNoMarkup(html)
  },
})
