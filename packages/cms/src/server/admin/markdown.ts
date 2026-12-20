import { parseMarkdown, type MdElement, type MdRoot, type ParseMarkdownOptions } from "hamur/markdown"
import { createError } from "hamur/server"
import { DiagnosticError } from "hamur/server/internal"
import { allowedBlock, componentName, contentProblem, isComponent, placeText, type Problem } from "../../body.ts"
import { assertEntryFits } from "../entry-size.ts"
import { keptIn, walkDocuments, type StoredEntry } from "../props.ts"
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

/** Why the block `node` is would not be added, and the texts it may stand as in the source. */
function blockProblem(
  node: MdElement,
  blocks: readonly AdminBlock[],
): { message: string; texts: string[] } | undefined {
  const [tag] = node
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
 * declare, in the props of a component too, whose place it names. What `stored`, the entry as it is, holds already is kept. A save checks the document again, the values of its props too.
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
    stored: StoredEntry
  },
): Promise<MdRoot> {
  assertEntryFits({ markdown })
  const source = markdown.replace(/\r\n?/g, "\n")
  const ast = await parsed(source, syntax)
  const isKept = keptIn(stored)
  const refused = ({ message, path }: Problem, texts: string[] = []) =>
    refusal(path.includes("props") ? `${placeText(path)}: ${message}` : message, lineOf(source, texts))
  const { document } = walkDocuments(async (node, at) => {
    const content = isComponent(node[0]) ? undefined : contentProblem(node)
    const problem = isComponent(node[0]) ? blockProblem(node, blocks) : content && { ...content, texts: [content.text] }
    return problem && !(await isKept(node))
      ? refused({ message: problem.message, path: at() }, problem.texts)
      : undefined
  }, refused)
  const problem = await document({ value: ast, at: [], required: false }, () => [])
  if (problem) throw problem
  assertEntryFits({ body: ast })
  return ast
}
