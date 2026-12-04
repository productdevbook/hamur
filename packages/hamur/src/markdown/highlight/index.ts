import type { MdNode } from "../ast.ts"
import { highlightWith, LANGUAGES, tokenizerLanguage } from "./languages.ts"
import type { HighlightTheme } from "./themes.ts"

export type { HighlightTheme }

/** A language of Hamur's tokenizer, by the name and the aliases a fence may give. */
export interface HighlightLanguage {
  name: string
  aliases: string[]
}

export const highlightLanguages: readonly HighlightLanguage[] = LANGUAGES.map(({ name, aliases }) => ({
  name,
  aliases: [...aliases],
}))

/** The lines of `code` as `tok-<kind>` spans, or `undefined` for a language the tokenizer does not know. */
export function highlight(code: string, language: string): MdNode[] | undefined {
  const found = tokenizerLanguage(language)
  return found && highlightWith(found, code)
}
