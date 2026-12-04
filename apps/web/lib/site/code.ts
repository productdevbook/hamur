const KEYWORDS =
  "import|export|from|const|let|var|return|function|default|await|async|if|else|new|true|false|null|undefined|type|interface|satisfies|as|of|in|for|throw|class|extends|typeof|void|try|catch|while|switch|case|break"

const SCRIPT = new RegExp(
  [
    String.raw`(?<com>//.*$)`,
    String.raw`(?<str>"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|` + "`[^`\\n]*`)",
    String.raw`(?<tag></?[A-Za-z][\w.:-]*|/?>)`,
    String.raw`(?<kw>\b(?:${KEYWORDS})\b)`,
    String.raw`(?<num>\b\d[\d_.]*\b)`,
    String.raw`(?<fn>\b[A-Za-z_$][\w$]*(?=\())`,
    String.raw`(?<prop>\b[A-Za-z_$][\w$]*(?=\s*:(?!:)))`,
  ].join("|"),
  "gm",
)

const SHELL = /(?<com>(?:^|\s)#(?= ).*$)|(?<str>"[^"\n]*"|'[^'\n]*')|(?<kw>^\$ )/gm

const JSON_TOKENS =
  /(?<prop>"(?:[^"\\\n]|\\.)*"(?=\s*:))|(?<str>"(?:[^"\\\n]|\\.)*")|(?<kw>\b(?:true|false|null)\b)|(?<num>-?\b\d[\d.eE+-]*\b)/g

const GRAPHQL =
  /(?<com>#.*$)|(?<str>"[^"\n]*")|(?<kw>\b(?:type|query|mutation|subscription|fragment|on|input|enum|schema|extend|scalar|interface|union)\b)|(?<prop>\b[A-Za-z_]\w*(?=\s*[:(]))/gm

const LANGUAGES: Record<string, { label: string; dot: string; pattern?: RegExp }> = {
  ts: { label: "TS", dot: "#3178c6", pattern: SCRIPT },
  tsx: { label: "TSX", dot: "#3178c6", pattern: SCRIPT },
  js: { label: "JS", dot: "#c49b00", pattern: SCRIPT },
  jsx: { label: "JSX", dot: "#c49b00", pattern: SCRIPT },
  sh: { label: "Shell", dot: "#6f6f6f", pattern: SHELL },
  json: { label: "JSON", dot: "#c49b00", pattern: JSON_TOKENS },
  http: { label: "HTTP", dot: "#6f6f6f" },
  graphql: { label: "GraphQL", dot: "#e535ab", pattern: GRAPHQL },
  sql: { label: "SQL", dot: "#8f6ad6" },
  vue: { label: "Vue", dot: "#41b883", pattern: SCRIPT },
  svelte: { label: "Svelte", dot: "#ff3e00", pattern: SCRIPT },
  text: { label: "Text", dot: "#6f6f6f" },
}

const EXTENSIONS: Record<string, string> = {
  ts: "ts",
  mts: "ts",
  tsx: "tsx",
  js: "js",
  mjs: "js",
  jsx: "jsx",
  vue: "vue",
  svelte: "svelte",
  json: "json",
  jsonc: "json",
  graphql: "graphql",
  gql: "graphql",
  sql: "sql",
  sh: "sh",
}

const ENTITIES: Record<string, string> = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'" }
const ESCAPES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }

export const unescapeHtml = (text: string) => text.replace(/&(?:amp|lt|gt|quot|#39);/g, (entity) => ENTITIES[entity]!)
export const escapeHtml = (text: string) => text.replace(/[&<>"']/g, (char) => ESCAPES[char]!)

export function highlight(code: string, language: string): string {
  const pattern = LANGUAGES[language]?.pattern
  if (!pattern) return escapeHtml(code)
  let out = ""
  let last = 0
  for (const match of code.matchAll(pattern)) {
    const kind = Object.entries(match.groups ?? {}).find(([, value]) => value !== undefined)?.[0]
    if (!kind) continue
    out += escapeHtml(code.slice(last, match.index))
    out += `<span class="tk-${kind}">${escapeHtml(match[0])}</span>`
    last = match.index + match[0].length
  }
  return out + escapeHtml(code.slice(last))
}

/** One file of a code block. In `code`, `[[word]]` marks a word and `@@1` places note 1. */
export interface CodeFile {
  name: string
  code: string
  label?: string
  lang?: string
  shell?: boolean
  numbers?: boolean
  hl?: number[]
  add?: number[]
  del?: number[]
  focus?: number[]
  collapse?: number
  /** Take the code as it is, with no marks or notes. */
  raw?: boolean
}

export interface CodeBlock {
  files: CodeFile[]
  notes?: string[]
  caption?: string
  kind?: "files" | "lib"
}

export const languageOf = (name: string) => EXTENSIONS[name.split(".").pop()!.toLowerCase()] ?? "text"

const ICON = (path: string) =>
  `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`
const COPY_ICON = ICON(
  '<rect x="9" y="9" width="11" height="11" rx="2"></rect><path d="M5 15V5a2 2 0 012-2h10"></path>',
)
const WRAP_ICON = ICON('<path d="M4 6h16M4 12h13a3 3 0 010 6h-4M15 16l-2 2 2 2M4 18h5"></path>')

const badge = (n: string) => `<span class="code-note" aria-label="note ${n}">${n}</span>`

const pill = (language: string) =>
  `<span style="--dot:${LANGUAGES[language]!.dot}" class="code-lang">${LANGUAGES[language]!.label}</span>`

function path(name: string): string {
  const cut = name.lastIndexOf("/")
  return cut < 0
    ? `<span class="code-file">${escapeHtml(name)}</span>`
    : `<span class="code-dir">${escapeHtml(name.slice(0, cut + 1))}</span><span class="code-file">${escapeHtml(name.slice(cut + 1))}</span>`
}

function line(text: string, language: string, raw = false): string {
  if (raw) return highlight(text, language)
  let out = ""
  for (const part of text.split(/(\[\[.+?\]\]|\s*@@\d)/)) {
    if (!part) continue
    const note = /^\s*@@(\d)$/.exec(part)
    if (note) out += ` ${badge(note[1]!)}`
    else if (part.startsWith("[[")) out += `<mark>${highlight(part.slice(2, -2), language)}</mark>`
    else out += highlight(part, language)
  }
  return out
}

function rows(file: CodeFile, language: string): string[] {
  const shell = file.shell ?? language === "sh"
  const numbers = file.numbers ?? !shell
  const sets = { hl: new Set(file.hl), add: new Set(file.add), del: new Set(file.del), focus: new Set(file.focus) }
  const gutter = numbers || sets.add.size > 0 || sets.del.size > 0
  return file.code.split("\n").map((text, at) => {
    const n = at + 1
    const kind = sets.add.has(n) ? "add" : sets.del.has(n) ? "del" : sets.hl.has(n) ? "hl" : ""
    const mark = kind === "add" ? "+" : kind === "del" ? "−" : numbers ? String(n) : ""
    const dim = sets.focus.size > 0 && !sets.focus.has(n)
    let content: string
    let cmd = ""
    if (shell) {
      if (text.startsWith("$ ")) {
        content = `<span class="code-prompt">$ </span>${line(text.slice(2), "sh", file.raw)}`
        cmd = " data-cmd"
      } else content = `<span class="code-out">${line(text, "sh", file.raw)}</span>`
    } else content = line(text, language, file.raw)
    const classes = ["ln", kind, dim ? "dim" : ""].filter(Boolean).join(" ")
    return `<span class="${classes}"${cmd}>${gutter ? `<span class="ln-n" aria-hidden="true">${mark}</span>` : '<span class="ln-pad" aria-hidden="true"></span>'}<span class="ln-c">${content || " "}</span></span>`
  })
}

function pane(file: CodeFile, at: number, multi: boolean): string {
  const language = file.lang ?? (file.shell ? "sh" : languageOf(file.name))
  const lines = rows(file, language)
  const fold = file.collapse && lines.length > file.collapse + 2 ? file.collapse : 0
  const body = fold
    ? `${lines.slice(0, fold).join("")}<span class="code-rest">${lines.slice(fold).join("")}</span>`
    : lines.join("")
  const sub = multi ? `<div class="code-sub">${pill(language)}${path(file.name)}</div>` : ""
  const more = fold
    ? `<button type="button" class="code-more needs-js" data-more="${lines.length - fold}" aria-expanded="false">Show ${lines.length - fold} more lines</button>`
    : ""
  return `<div class="code-pane${at === 0 ? " on" : ""}"${fold ? " data-fold" : ""}${multi ? ` role="tabpanel"` : ""}${file.shell || language === "sh" ? " data-shell" : ""}>${sub}<pre tabindex="0"><code>${body}</code></pre>${more}</div>`
}

/** The HTML of a code block: tabs or a file line, wrap and copy, numbered lines, notes and a caption. Runs at build or on the server. */
export function renderCode({ files, notes, caption, kind = "files" }: CodeBlock): string {
  const multi = files.length > 1
  const first = files[0]!
  const language = first.lang ?? (first.shell ? "sh" : languageOf(first.name))
  const head = multi
    ? `<div class="code-tabs needs-js" role="tablist" aria-label="${kind === "lib" ? "UI library" : "Files"}">${files
        .map((file, at) => {
          const label = file.label ?? file.name.split("/").pop()!
          const dot =
            kind === "lib" ? `<i style="background:${LANGUAGES[file.lang ?? languageOf(file.name)]!.dot}"></i>` : ""
          return `<button type="button" role="tab" aria-selected="${at === 0}" data-tab="${at}">${dot}${escapeHtml(label)}</button>`
        })
        .join("")}</div>`
    : `<div class="code-name">${pill(language)}${first.name ? `<span class="code-path">${path(first.name)}</span>` : ""}</div>`
  const tools = `<div class="code-tools"><button type="button" class="needs-js" data-wrap aria-pressed="false" aria-label="Wrap long lines">${WRAP_ICON}<span>Wrap</span></button><button type="button" class="needs-js" data-copy aria-label="Copy code">${COPY_ICON}<span>Copy</span></button></div>`
  const foot =
    notes?.length || caption
      ? `<figcaption class="code-foot">${notes?.length ? `<ol>${notes.map((note, at) => `<li>${badge(String(at + 1))}<span>${note}</span></li>`).join("")}</ol>` : ""}${caption ? `<span class="code-caption">${caption}</span>` : ""}</figcaption>`
      : ""
  return `<figure class="code${kind === "lib" ? " code-lib" : ""}"><div class="code-bar">${head}${tools}</div>${files.map((file, at) => pane(file, at, multi)).join("")}${foot}</figure>`
}

const BLOCK = /<pre><code(?: class="language-([\w-]+)")?>([\s\S]*?)<\/code><\/pre>/g

/** Replaces each rendered Markdown fence with a code block. */
export function decorateCode(html: string, files: ReadonlyArray<string | null> = []): string {
  let index = 0
  return html.replace(BLOCK, (_match, language: string | undefined, body: string) => {
    const file = files[index++] ?? null
    const known = language && LANGUAGES[language] ? language : "text"
    return renderCode({
      files: [{ name: file ?? "", lang: known, code: unescapeHtml(body).replace(/\n$/, ""), raw: true }],
    })
  })
}
