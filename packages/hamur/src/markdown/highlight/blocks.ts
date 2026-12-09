import { DiagnosticError } from "../../shared/diagnostic-link.ts"
import { childrenOf, type MdElement, type MdNode, type MdRoot } from "../ast.ts"
import { atOf } from "../frontmatter.ts"
import type { MarkdownOptions } from "../options.ts"
import { highlightWith, tokenizerLanguage, type Language } from "./languages.ts"

/** One code block as the `markdown:highlight` build hook gets it. */
export interface HighlightBlock {
  code: string
  /** The fence's language as written, `""` without one. */
  language: string
  /** The info string after the language, `""` without one. */
  meta: string
  filename?: string
  highlights: number[]
  /** The document's path relative to the app root. */
  file?: string
}

export type HighlightHookResult = MdNode | string | undefined

export interface HighlightContext {
  file: string | undefined
  setting: MarkdownOptions["highlight"]
  hook?: (block: HighlightBlock) => HighlightHookResult | Promise<HighlightHookResult>
  /** The languages modules added with `addHighlightLanguage`, read at each block. */
  languages?: readonly Language[]
  /** The source line of each `pre` the pre-pass read. */
  lines: WeakMap<MdElement, number>
  warn?(message: string): void
}

/** Each `pre` whose `code` holds one string goes to the hook, then to the tokenizer; a block any other plugin wrote is left alone. */
export async function highlightBlocks(ast: MdRoot, context: HighlightContext): Promise<void> {
  const blocks: MdElement[] = []
  const visit = (node: MdNode): void => {
    if (typeof node === "string") return
    if (node[0] === "pre") return void blocks.push(node)
    for (const child of childrenOf(node)) visit(child)
  }
  visit(ast)
  for (const pre of blocks) await highlightBlock(pre, context)
}

async function highlightBlock(pre: MdElement, context: HighlightContext): Promise<void> {
  const child = pre[2]
  const code = pre.length === 3 && Array.isArray(child) && child[0] === "code" ? child : undefined
  const text =
    code === undefined
      ? undefined
      : code.length === 2
        ? ""
        : code.length === 3 && typeof code[2] === "string"
          ? code[2]
          : undefined
  if (code === undefined || text === undefined) return
  const props = pre[1]
  const line = context.lines.get(pre)
  const where =
    context.file !== undefined && line !== undefined
      ? `${context.file}:${line}: `
      : context.file !== undefined
        ? `${context.file}: `
        : line !== undefined
          ? `line ${line}: `
          : ""
  const language = typeof props.language === "string" ? props.language : ""
  const meta = typeof props.meta === "string" ? props.meta : ""
  const highlights = Array.isArray(props.highlights)
    ? props.highlights.filter((value): value is number => typeof value === "number")
    : []
  const count = text === "" ? 0 : text.split("\n").length - (text.endsWith("\n") ? 1 : 0)
  if (highlights.some((value) => value > count))
    context.warn?.(`${where}fence {${/\{([^}]*)\}/.exec(meta)?.[1] ?? ""}}: the block has ${count} lines`)

  if (context.hook) {
    let result: unknown
    try {
      result = await context.hook({
        code: text,
        language,
        meta,
        ...(typeof props.filename === "string" ? { filename: props.filename } : {}),
        highlights,
        ...(context.file === undefined ? {} : { file: context.file }),
      })
    } catch (error) {
      throw new Error(`${where}markdown:highlight failed: ${error instanceof Error ? error.message : String(error)}`, {
        cause: error,
      })
    }
    if (typeof result === "string") return void code.splice(2, code.length, ["html", { text }, result])
    if (isElement(result))
      return void code.splice(2, code.length, ...(result[0] === "root" ? childrenOf(result) : [result]))
    if (result !== undefined)
      throw new DiagnosticError(
        "HAMUR_E1318",
        `markdown:highlight returned ${result === null ? "null" : Array.isArray(result) ? "array" : typeof result}; return a Markdown AST node, an HTML string or undefined`,
        atOf(where),
      )
  }

  const found = tokenizerLanguage(language, context.languages)
  if (!found || !allows(context.setting, found.name, context.languages)) return
  const lines = highlightWith(found, text)
  const marked = new Set(highlights)
  let number = 0
  for (const node of lines) {
    if (typeof node === "string") continue
    number++
    if (marked.has(number)) node[1] = { class: `${node[1].class} line-highlight` }
  }
  code.splice(2, code.length, ...lines)
}

function isElement(value: unknown): value is MdElement {
  return (
    Array.isArray(value) &&
    typeof value[0] === "string" &&
    typeof value[1] === "object" &&
    value[1] !== null &&
    !Array.isArray(value[1])
  )
}

/** `markdown.highlight`: `false` turns the tokenizer off; `langs` keeps only those languages and `excludeLangs` drops some, by name or alias. */
function allows(setting: MarkdownOptions["highlight"], name: string, extra: readonly Language[] | undefined): boolean {
  if (setting === false) return false
  if (setting?.langs && !setting.langs.some((entry) => tokenizerLanguage(entry, extra)?.name === name)) return false
  return !setting?.excludeLangs?.some((entry) => tokenizerLanguage(entry, extra)?.name === name)
}
