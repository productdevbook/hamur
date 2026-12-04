import type { MdNode } from "../ast.ts"
import { tokenizeBash } from "./bash.ts"
import { tokenizeCss } from "./css.ts"
import { scanDiff } from "./diff.ts"
import { tokenizeGo } from "./go.ts"
import { tokenizeGraphql } from "./graphql.ts"
import { tokenizeJson } from "./json.ts"
import { tokenizeMarkdown } from "./markdown.ts"
import { tokenizeMarkup } from "./markup.ts"
import { tokenizePython } from "./python.ts"
import { tokenizeRust } from "./rust.ts"
import { tokenizeScript } from "./script.ts"
import { tokenizeShellSession } from "./shell-session.ts"
import { tokenizeSql } from "./sql.ts"
import { toLines, type Token } from "./tokens.ts"
import { tokenizeToml } from "./toml.ts"
import { tokenizeYaml } from "./yaml.ts"

export interface Language {
  name: string
  aliases: string[]
  tokenize(code: string): Token[]
  /** An extra class for each line, by line number from 0. */
  lineClasses?(code: string): ReadonlyArray<string | undefined>
}

export const LANGUAGES: readonly Language[] = [
  {
    name: "ts",
    aliases: ["typescript", "mts", "cts"],
    tokenize: (code) => tokenizeScript(code, { ts: true, jsx: false }).list,
  },
  { name: "tsx", aliases: [], tokenize: (code) => tokenizeScript(code, { ts: true, jsx: true }).list },
  {
    name: "js",
    aliases: ["javascript", "mjs", "cjs"],
    tokenize: (code) => tokenizeScript(code, { ts: false, jsx: false }).list,
  },
  { name: "jsx", aliases: [], tokenize: (code) => tokenizeScript(code, { ts: false, jsx: true }).list },
  { name: "json", aliases: ["jsonc"], tokenize: (code) => tokenizeJson(code).list },
  { name: "css", aliases: [], tokenize: (code) => tokenizeCss(code).list },
  { name: "html", aliases: ["htm"], tokenize: (code) => tokenizeMarkup(code, "html").list },
  { name: "bash", aliases: ["sh", "shell", "zsh"], tokenize: (code) => tokenizeBash(code).list },
  { name: "vue", aliases: [], tokenize: (code) => tokenizeMarkup(code, "vue").list },
  { name: "svelte", aliases: [], tokenize: (code) => tokenizeMarkup(code, "svelte").list },
  { name: "yaml", aliases: ["yml"], tokenize: (code) => tokenizeYaml(code).list },
  { name: "toml", aliases: [], tokenize: (code) => tokenizeToml(code).list },
  { name: "markdown", aliases: ["md"], tokenize: (code) => tokenizeMarkdown(code).list },
  {
    name: "diff",
    aliases: [],
    tokenize: (code) => scanDiff(code).tokens.list,
    lineClasses: (code) => scanDiff(code).classes,
  },
  { name: "sql", aliases: [], tokenize: (code) => tokenizeSql(code).list },
  { name: "graphql", aliases: ["gql"], tokenize: (code) => tokenizeGraphql(code).list },
  { name: "python", aliases: ["py"], tokenize: (code) => tokenizePython(code).list },
  { name: "go", aliases: [], tokenize: (code) => tokenizeGo(code).list },
  { name: "rust", aliases: ["rs"], tokenize: (code) => tokenizeRust(code).list },
  { name: "shell-session", aliases: ["console"], tokenize: (code) => tokenizeShellSession(code).list },
]

const BUILT_IN = new Map<string, Language>(
  LANGUAGES.flatMap((language) =>
    [language.name, ...language.aliases].map((name): [string, Language] => [name, language]),
  ),
)

/** The tokenizer language a fence's language or alias names, any case; `extra` are the languages modules added. */
export function tokenizerLanguage(name: string, extra: readonly Language[] = []): Language | undefined {
  const lower = name.toLowerCase()
  return (
    BUILT_IN.get(lower) ??
    extra.find(
      (language) =>
        language.name.toLowerCase() === lower || language.aliases.some((alias) => alias.toLowerCase() === lower),
    )
  )
}

/** The lines of `code` as `line` spans of `language`. */
export function highlightWith(language: Language, code: string): MdNode[] {
  return toLines(language.tokenize(code), code, language.lineClasses?.(code))
}
