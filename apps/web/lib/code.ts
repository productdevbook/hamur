import { escapeHtml } from "./html.ts"

const KEYWORDS =
  "import|export|from|const|let|var|return|function|default|await|async|if|else|new|true|false|null|undefined|type|interface|satisfies|as|of|in|for|throw|class|extends|typeof|void|try|catch|while|switch|case|break"

const SCRIPT = new RegExp(
  [
    String.raw`(?<c>//.*$)`,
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
  ts: { label: "TS", tokens: SCRIPT },
  mts: { label: "TS", tokens: SCRIPT },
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
  sh: { label: "Shell", tokens: SHELL },
  bash: { label: "Shell", tokens: SHELL },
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

/** Code that scrolls sideways, so the keyboard reaches it. */
export const pre = (code: string, language: string, label: string): string =>
  `<pre tabindex="0" aria-label="${escapeHtml(label)}"><code>${highlight(code, language)}</code></pre>`

export function codeBlock({ name, language, code }: CodeFile): string {
  const label = languageLabel(language)
  return `<figure class="cb"><figcaption><code>${escapeHtml(name ?? label)}</code><button type="button" data-copy>Copy</button></figcaption>${pre(code, language, name ?? `${label} code`)}</figure>`
}

export interface LibraryFile extends CodeFile {
  /** The UI library, as its package names it: `react`. */
  id: string
  library: string
}

/** One example in several UI libraries. A choice in one of them holds for every block of the page (`tabs.ts`). */
export function libraryTabs(files: LibraryFile[]): string {
  const id = `tabs-${files.reduce((hash, file) => [...file.code].reduce((sum, char) => (sum * 31 + char.charCodeAt(0)) >>> 0, hash), 7).toString(36)}`
  const tabs = files
    .map(
      (file, at) =>
        `<button type="button" role="tab" id="${id}-${file.id}" aria-controls="${id}-${file.id}-code" aria-selected="${at === 0}"${at ? ' tabindex="-1"' : ""} data-library="${file.id}">${escapeHtml(file.library)}</button>`,
    )
    .join("")
  const panels = files
    .map(
      (file, at) =>
        `<div role="tabpanel" id="${id}-${file.id}-code" aria-labelledby="${id}-${file.id}"${at ? " hidden" : ""}>${file.name ? `<p class="ltf"><code>${escapeHtml(file.name)}</code></p>` : ""}${pre(file.code, file.language, `${file.library} code`)}</div>`,
    )
    .join("")
  return `<figure class="cb lt"><figcaption><span role="tablist" aria-label="UI library">${tabs}</span><button type="button" data-copy>Copy</button></figcaption>${panels}</figure>`
}

/** The files of a build: one line each in `text`, two spaces for a level, the note after the path. */
export function outputTree(text: string): string {
  const rows = text.split("\n").flatMap((line) => {
    const [, indent, path, note] = /^( *)(\S+(?:, \S+)*)\s*(.*)$/.exec(line) ?? []
    return path
      ? [`<li style="--d:${indent!.length / 2}"><code>${escapeHtml(path)}</code><span>${escapeHtml(note!)}</span></li>`]
      : []
  })
  return `<ul class="out-tree">${rows.join("")}</ul>`
}
