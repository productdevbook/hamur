import { DiagnosticError } from "../../shared/diagnostic-link.ts"
import { HAMUR_E1318 } from "../../shared/diagnostics/build/HAMUR_E1318.ts"
import { HAMUR_E1496 } from "../../shared/diagnostics/build/HAMUR_E1496.ts"
import { childrenOf, type MdElement, type MdNode, type MdRoot } from "../ast.ts"
import { atOf } from "../frontmatter.ts"
import type { MarkdownOptions } from "../options.ts"
import { htmlBlock } from "./html-block.ts"
import { highlightWith, tokenizerLanguage, type Language } from "./languages.ts"

const FENCE_PROPS = ["language", "filename", "highlights", "meta"]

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
    const whole = wholeBlock(result, text)
    if (whole) {
      const kept = Object.fromEntries(FENCE_PROPS.filter((name) => name in props).map((name) => [name, props[name]!]))
      const inner = childrenOf(whole.pre).filter((child) => typeof child !== "string" || child.trim() !== "")
      const [only] = inner
      if (inner.length !== 1 || typeof only === "string" || only![0] !== "code")
        throw new DiagnosticError(HAMUR_E1496, {}, atOf(where))
      const own = only![1].class
      if (language && typeof own === "string" && !/(^|\s)language-/.test(own))
        only![1] = { ...only![1], class: `language-${language} ${own}` }
      return void pre.splice(1, pre.length - 1, { ...kept, ...whole.pre[1] }, only!)
    }
    if (typeof result === "string") return void code.splice(2, code.length, ["html", { text }, result])
    if (isElement(result))
      return void code.splice(2, code.length, ...(result[0] === "root" ? childrenOf(result) : [result]))
    if (result !== undefined)
      throw new DiagnosticError(
        HAMUR_E1318,
        { type: result === null ? "null" : Array.isArray(result) ? "array" : typeof result },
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

/** The `pre` a hook result is when it is a whole block: an element `pre`, a `root` with one `pre`, or an HTML string that is one `<pre>`. */
function wholeBlock(result: unknown, text: string): { pre: MdElement } | undefined {
  if (typeof result === "string") {
    const block = htmlBlock(result, text)
    return block ? { pre: block.code ? ["pre", block.props, block.code] : ["pre", block.props] } : undefined
  }
  const element = hookPre(result)
  return element ? { pre: element } : undefined
}

/** The `pre` element a hook result is, or the one a `root` holds alone; not an HTML string. */
export function hookPre(result: unknown): MdElement | undefined {
  if (!isElement(result)) return undefined
  if (result[0] === "pre") return result
  if (result[0] !== "root") return undefined
  const [only, ...rest] = childrenOf(result).filter((child) => typeof child !== "string" || child.trim() !== "")
  return rest.length === 0 && isElement(only) && only[0] === "pre" ? only : undefined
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
