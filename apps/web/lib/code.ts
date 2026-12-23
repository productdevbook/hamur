import { escapeHtml } from "./html.ts"
import { copyButton } from "./parts.ts"

const KEYWORDS =
  "import|export|from|const|let|var|return|function|default|await|async|if|else|new|true|false|null|undefined|type|interface|satisfies|as|of|in|for|throw|class|extends|typeof|void|try|catch|while|switch|case|break"

const SCRIPT = new RegExp(
  [
    String.raw`(?<c>(?<!:)//.*$|/\*[^]*?\*/)`,
    String.raw`(?<s>"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|` + "`[^`\\n]*`)",
    String.raw`(?<t></?[A-Za-z][\w.:-]*|/?>)`,
    String.raw`(?<k>\b(?:${KEYWORDS})\b)`,
    String.raw`(?<n>\b\d[\d_.]*\b)`,
    String.raw`(?<f>\b[A-Za-z_$][\w$]*(?=\())`,
  ].join("|"),
  "gm",
)

const SHELL = /(?<c>(?:^|\s)#(?= ).*$)|(?<s>"[^"\n]*"|'[^'\n]*')/gm

const JSON_TOKENS = /(?<s>"(?:[^"\\\n]|\\.)*")|(?<c>\/\/.*$)|(?<k>\b(?:true|false|null)\b)|(?<n>-?\b\d[\d.eE+-]*\b)/gm

const GRAPHQL =
  /(?<c>#.*$)|(?<s>"[^"\n]*")|(?<k>\b(?:type|query|mutation|subscription|fragment|on|input|enum|schema|extend|scalar|interface|union)\b)/gm

const SQL =
  /(?<c>--.*$)|(?<s>'[^'\n]*')|(?<k>\b(?:create|table|insert|into|select|from|update|set|delete|where|values|order|by|not|null|primary|key|references|index|on|default|and)\b)|(?<n>\b\d+\b)/gim

/** The name a code block shows for a language, and the tokens that get a colour. */
const LANGUAGES: Record<string, { label: string; tokens?: RegExp }> = {
  ts: { label: "TypeScript", tokens: SCRIPT },
  mts: { label: "TypeScript", tokens: SCRIPT },
  tsx: { label: "TSX", tokens: SCRIPT },
  js: { label: "JS", tokens: SCRIPT },
  mjs: { label: "JS", tokens: SCRIPT },
  jsx: { label: "JSX", tokens: SCRIPT },
  vue: { label: "Vue", tokens: SCRIPT },
  svelte: { label: "Svelte", tokens: SCRIPT },
  html: { label: "HTML", tokens: SCRIPT },
  mdx: { label: "MDX" },
  md: { label: "Markdown" },
  css: { label: "CSS" },
  scss: { label: "SCSS" },
  sh: { label: "Terminal", tokens: SHELL },
  bash: { label: "Terminal", tokens: SHELL },
  yml: { label: "YAML", tokens: SHELL },
  yaml: { label: "YAML", tokens: SHELL },
  toml: { label: "TOML", tokens: SHELL },
  dockerfile: { label: "Dockerfile", tokens: SHELL },
  json: { label: "JSON", tokens: JSON_TOKENS },
  jsonc: { label: "JSON", tokens: JSON_TOKENS },
  http: { label: "HTTP" },
  graphql: { label: "GraphQL", tokens: GRAPHQL },
  sql: { label: "SQL", tokens: SQL },
  text: { label: "Text" },
}

const languageLabel = (language: string): string => LANGUAGES[language]?.label ?? (language || "Text")

export function highlight(code: string, language: string): string {
  const tokens = LANGUAGES[language]?.tokens
  if (!tokens) return escapeHtml(code)
  let out = ""
  let last = 0
  for (const match of code.matchAll(tokens)) {
    const kind = Object.entries(match.groups ?? {}).find(([, value]) => value !== undefined)?.[0]
    if (!kind) continue
    out += `${escapeHtml(code.slice(last, match.index))}<i class="${kind}">${escapeHtml(match[0])}</i>`
    last = match.index + match[0].length
  }
  return out + escapeHtml(code.slice(last))
}

export interface CodeFile {
  /** The file's path in the reader's app, when the page says it. */
  name?: string
  language: string
  code: string
}

const MESSAGE = /^HAMUR_[EW]\d/

/** Code that scrolls sideways, so the keyboard reaches it; a diagnostic is one long line, which wraps. */
const pre = (code: string, language: string, label: string): string =>
  `<pre tabindex="0" aria-label="${escapeHtml(label)}"${MESSAGE.test(code) ? " data-wrap" : ""}><code>${highlight(code, language)}</code></pre>`

const block = (bar: string, code: string): string =>
  `<div class="u-codeblock" data-bar><div class="u-codebar">${bar}${copyButton()}</div>${code}</div>`

export function codeBlock({ name, language, code }: CodeFile): string {
  const shown = name ?? (MESSAGE.test(code) ? "Message" : languageLabel(language))
  return block(
    `<span class="u-codename">${escapeHtml(shown)}</span>`,
    `<div class="u-code">${pre(code, language, name ?? `${shown} code`)}</div>`,
  )
}

export interface LibraryFile extends CodeFile {
  /** The UI library, as its package names it: `react`. */
  id: string
  library: string
}

/** One example in several UI libraries. A choice in one of them holds for every block of the page (`library-tabs.ts`). */
export function libraryTabs(files: LibraryFile[]): string {
  const id = `tabs-${files.reduce((hash, file) => [...file.code].reduce((sum, char) => (sum * 31 + char.charCodeAt(0)) >>> 0, hash), 7).toString(36)}`
  const tabs = files
    .map(
      (file, at) =>
        `<button type="button" class="u-tab" role="tab" id="${id}-${file.id}" aria-controls="${id}-${file.id}-code" aria-selected="${at === 0}"${at ? ' tabindex="-1"' : ""} data-library="${file.id}">${escapeHtml(file.library)}</button>`,
    )
    .join("")
  const panels = files
    .map(
      (file, at) =>
        `<div class="u-code" role="tabpanel" id="${id}-${file.id}-code" aria-labelledby="${id}-${file.id}"${at ? " hidden" : ""}>${file.name ? `<p class="sv-file">${escapeHtml(file.name)}</p>` : ""}${pre(file.code, file.language, `${file.library} code`)}</div>`,
    )
    .join("")
  return block(`<div class="u-tabs" role="tablist" aria-label="UI library">${tabs}</div>`, panels)
}
