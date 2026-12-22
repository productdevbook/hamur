import { DiagnosticError, diagnostic } from "../shared/diagnostics/index.ts"
import type { HamurContext } from "../build/context.ts"
import { buildLogger } from "../log/index.ts"
import { tokenizerLanguage } from "../markdown/highlight/languages.ts"
import type { TokenKind } from "../markdown/highlight/tokens.ts"
import type { ParseMarkdownOptions } from "../markdown/options.ts"
import type { MarkdownDocument } from "../markdown/parse.ts"
import { kitState, useHamur } from "./context.ts"

/** One token of a language added with `addHighlightLanguage`; a `kind` of `undefined` is plain text. */
export interface HighlightToken {
  kind?: TokenKind
  text: string
}

/**
 * `parseMarkdown` as the build runs it for Markdown pages, with the `markdown:highlight` hook, for a module that
 * parses Markdown at build (`@hamur/content`). The hooks are read at each call, so hooks added after `setup` count.
 */
export function useMarkdownParser(): (source: string, options?: ParseMarkdownOptions) => Promise<MarkdownDocument> {
  const hamur = useHamur()
  const warn = (message: string): void => buildLogger("markdown").warn(message)
  return async (source, options = {}) => {
    const { parseMarkdownWith } = await import("../markdown/parse.ts")
    const { markdownHighlightHook } = await import("../build/markdown-pages.ts")
    return parseMarkdownWith(
      "app",
      source,
      options,
      { remark: [], rehype: [], warn },
      markdownHighlightHook(hamur).hook,
      kitState(hamur).highlightLanguages,
    )
  }
}

/** The components a document names without an import, by their Markdown name (`MyCard.tsx` → `my-card`). */
export async function markdownComponentFiles(hamur: HamurContext): Promise<Array<{ name: string; file: string }>> {
  return (await import("../build/markdown-pages.ts")).markdownComponentFiles(hamur)
}

/** Adds a language to the build's tokenizer; `tokenize` returns the tokens of each line of the code. */
export function addHighlightLanguage({
  name,
  aliases = [],
  tokenize,
}: {
  name: string
  aliases?: string[]
  tokenize(code: string): HighlightToken[][]
}): void {
  const hamur = useHamur()
  if (typeof name !== "string" || name === "")
    throw new DiagnosticError(
      "HAMUR_E1272",
      diagnostic("HAMUR_E1272", {
        fn: "addHighlightLanguage",
        name: JSON.stringify(name),
        rule: "must be a non-empty string",
      }),
    )
  if (!Array.isArray(aliases) || aliases.some((alias) => typeof alias !== "string" || alias === ""))
    throw new DiagnosticError(
      "HAMUR_E1279",
      diagnostic("HAMUR_E1279", {
        fn: "addHighlightLanguage",
        subject: `aliases of "${name}"`,
        problem: "must be an array of non-empty strings",
      }),
    )
  if (typeof tokenize !== "function")
    throw new DiagnosticError(
      "HAMUR_E1279",
      diagnostic("HAMUR_E1279", {
        fn: "addHighlightLanguage",
        subject: `"${name}"`,
        problem: "needs a tokenize function",
      }),
    )
  const state = kitState(hamur)
  for (const taken of [name, ...aliases])
    if (tokenizerLanguage(taken, state.highlightLanguages))
      throw new DiagnosticError(
        "HAMUR_E1274",
        diagnostic("HAMUR_E1274", { fn: "addHighlightLanguage", subject: `"${taken}"`, by: "an existing language" }),
      )
  state.highlightLanguages.push({
    name,
    aliases,
    tokenize(code) {
      const lines = tokenize(code)
      const tokens = lines.flatMap((line, index) => [
        ...line.map(({ kind, text }) => ({ kind, text })),
        ...(index < lines.length - 1 ? [{ kind: undefined, text: "\n" }] : []),
      ])
      if (tokens.map((token) => token.text).join("") !== code)
        throw new DiagnosticError("HAMUR_E1298", diagnostic("HAMUR_E1298", { name }))
      return tokens
    },
  })
}
