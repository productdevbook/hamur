import { parseMarkdown, type MdElement, type MdRoot, type ParseMarkdownOptions } from "hamur/markdown"
import { createError } from "hamur/server"
import { DiagnosticError } from "hamur/server/internal"
import {
  ACTING_SLOTS,
  allowedBlock,
  componentName,
  documentElements,
  documentProblem,
  IMAGE_SCHEMES,
  isComponent,
  safeUrl,
} from "../../body.ts"
import { assertEntryFits } from "../entry-size.ts"
import { keptKey, storedElements } from "../props.ts"
import type { AdminBlock } from "./types.ts"

/** The `markdown` options of the app that say how a text is read; `u` and `math` are never made, as no save takes them. */
export type MarkdownSyntax = Pick<ParseMarkdownOptions, "autolinks" | "hardSoftBreaks" | "wikiLinks">

/** `parseMarkdown` reads a first `---` as frontmatter and takes the first `<!--more-->` away: with one of its own before the source, the source keeps both. */
const BEFORE = "<!--more-->\n\n"
const LINES_BEFORE = 2
/** Between the braces of `{{ $doc.title }}`, which would be replaced by a field of the frontmatter: an entry's document has none. */
const APART = "\uE000"

const refusal = (message: string, line?: number) =>
  createError({ status: 422, message: line === undefined ? message : `Line ${line}: ${message}` })

async function parsed(source: string, syntax: MarkdownSyntax): Promise<MdRoot> {
  try {
    const { ast } = await parseMarkdown(BEFORE + source.replace(/\{(?=\{[ \t]*\$doc)/g, `{${APART}`), {
      ...syntax,
      html: true,
      underline: false,
      latexMath: false,
      highlight: false,
    })
    return JSON.parse(JSON.stringify(ast).replaceAll(`{${APART}{`, "{{")) as MdRoot
  } catch (error) {
    if (!(error instanceof DiagnosticError)) throw error
    const line = /^line (\d+)$/.exec(error.at ?? "")?.[1]
    throw refusal(error.text.replace(/^Markdown: /, ""), line === undefined ? undefined : Number(line) - LINES_BEFORE)
  }
}

const htmlOf = (node: MdElement) =>
  node
    .slice(2)
    .filter((child) => typeof child === "string")
    .join("")
    .trim()

/** What an element has in common with a stored one to be kept, whatever the checks say of it. */
function identityOf(node: MdElement): string | undefined {
  const [tag, props] = node
  if (tag === "html") return `html ${htmlOf(node)}`
  if (tag === "a") return `a ${props.href}`
  if (tag === "img") return `img ${props.src}`
  return keptKey(node)
}

/** Why the visual editor would not add `node`, and the texts it may stand as in the source. */
function problemOf(node: MdElement, blocks: readonly AdminBlock[]): { message: string; texts: string[] } | undefined {
  const [tag, props] = node
  if (tag === "html") {
    const html = htmlOf(node)
    const [first = ""] = html.split("\n")
    if (html === "") return undefined
    return {
      message: `Raw HTML is not taken: ${first.slice(0, 60)}; write "\\<" for a "<" in a text`,
      texts: [html, first],
    }
  }
  if (tag === "a" && typeof props.href === "string" && !safeUrl(props.href))
    return {
      message: `A link is a path, or a URL of http, https, mailto, tel or sms (got ${JSON.stringify(props.href)})`,
      texts: [props.href],
    }
  if (tag === "img" && !(typeof props.src === "string" && props.src !== "" && safeUrl(props.src, IMAGE_SCHEMES)))
    return {
      message: `An image is a path, or a URL of http or https (got ${JSON.stringify(props.src ?? "")})`,
      texts: typeof props.src === "string" && props.src !== "" ? [props.src] : [],
    }
  if (tag === "span") {
    const name = Object.keys(props).find((key) => /^on/i.test(key) || ACTING_SLOTS.has(key.toLowerCase()))
    return name === undefined
      ? undefined
      : { message: `${JSON.stringify(name)} cannot be an attribute of a span`, texts: [name] }
  }
  if (!isComponent(tag)) return undefined
  const component = componentName(tag)
  const declared = blocks.find(({ name }) => name === tag)?.props
  if (!declared)
    return {
      message: `${component} is no block of this site: a block is a component whose propsSchema gives a JSON Schema`,
      texts: [`:${tag}`, `:${component}`],
    }
  const left = allowedBlock(node, declared)
  const [prop] = left.props
  if (prop !== undefined)
    return { message: `${JSON.stringify(prop)} is not a prop ${component} declares`, texts: [prop] }
  const [slot] = left.slots
  return (
    slot && {
      message: `${JSON.stringify(slot.name)} cannot be the name of a slot of ${component}`,
      texts: [`#${slot.name}`],
    }
  )
}

/** The line of the one of `texts` that `source` holds once; the nodes say no place, and a guess among several would name a wrong line. */
function lineOf(source: string, texts: readonly string[]): number | undefined {
  for (const text of texts) {
    const at = source.indexOf(text)
    if (at !== -1 && source.indexOf(text, at + 1) === -1) return source.slice(0, at).split("\n").length
  }
  return undefined
}

/**
 * The nodes of `markdown`, the source of a document in the editor. Throws a 422 that names the line where it does not parse, or where it holds
 * what the visual editor does not add: raw HTML, a link or an image of another scheme, a component that is no block, or a prop it does not
 * declare. What `stored`, the entry as it is, holds already is kept. A save checks the document again, the values of its props too.
 */
export async function readMarkdown(
  markdown: string,
  {
    syntax,
    blocks,
    stored,
  }: {
    syntax: MarkdownSyntax
    blocks: readonly AdminBlock[]
    stored(): Promise<{ data: unknown; body: unknown } | undefined>
  },
): Promise<MdRoot> {
  assertEntryFits({ markdown })
  const source = markdown.replace(/\r\n?/g, "\n")
  const ast = await parsed(source, syntax)
  const problem = documentProblem(ast, [])
  if (problem) throw refusal(problem.message)
  let kept: Set<string | undefined> | undefined
  for (const { node } of documentElements(ast, () => [])) {
    const found = problemOf(node, blocks)
    if (!found) continue
    if (!kept) {
      const entry = await stored()
      kept = new Set(storedElements([entry?.body, entry?.data]).map(identityOf))
    }
    const identity = identityOf(node)
    if (identity === undefined || !kept.has(identity)) throw refusal(found.message, lineOf(source, found.texts))
  }
  assertEntryFits({ body: ast })
  return ast
}
