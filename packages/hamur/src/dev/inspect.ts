import { isAbsolute, relative, sep } from "node:path"
import { realPath } from "../build/paths.ts"
import type { InspectEntry, InspectStore } from "../build/transform-chain.ts"
import type { BuildTarget } from "../build/vfs.ts"

export interface DiffLine {
  kind: "same" | "add" | "del"
  text: string
}

const CONTEXT = 3
const MATRIX_LIMIT = 4_000_000

/** A line diff of `before` against `after`: the common head and tail are cut off, the rest is a longest-common-subsequence walk, or a plain replacement when the middle is too large for one. */
export function diffLines(before: string, after: string): DiffLine[] {
  const a = before.split("\n")
  const b = after.split("\n")
  let head = 0
  while (head < a.length && head < b.length && a[head] === b[head]) head++
  let tail = 0
  while (tail < a.length - head && tail < b.length - head && a[a.length - 1 - tail] === b[b.length - 1 - tail]) tail++
  const left = a.slice(head, a.length - tail)
  const right = b.slice(head, b.length - tail)
  const lines: DiffLine[] = a.slice(0, head).map((text) => ({ kind: "same", text }))
  if (left.length * right.length > MATRIX_LIMIT) {
    for (const text of left) lines.push({ kind: "del", text })
    for (const text of right) lines.push({ kind: "add", text })
  } else {
    const width = right.length + 1
    const common = new Uint32Array((left.length + 1) * width)
    for (let i = left.length - 1; i >= 0; i--) {
      for (let j = right.length - 1; j >= 0; j--) {
        common[i * width + j] =
          left[i] === right[j]
            ? common[(i + 1) * width + j + 1]! + 1
            : Math.max(common[(i + 1) * width + j]!, common[i * width + j + 1]!)
      }
    }
    let i = 0
    let j = 0
    while (i < left.length && j < right.length) {
      if (left[i] === right[j]) {
        lines.push({ kind: "same", text: left[i++]! })
        j++
      } else if (common[(i + 1) * width + j]! >= common[i * width + j + 1]!)
        lines.push({ kind: "del", text: left[i++]! })
      else lines.push({ kind: "add", text: right[j++]! })
    }
    while (i < left.length) lines.push({ kind: "del", text: left[i++]! })
    while (j < right.length) lines.push({ kind: "add", text: right[j++]! })
  }
  for (const text of a.slice(a.length - tail)) lines.push({ kind: "same", text })
  return lines
}

/** The module's path as the route names it: relative to `rootDir` (a real path, as Bun reports ids) when inside it, else its id. */
export function inspectName(id: string, rootDir: string): string {
  if (!isAbsolute(id)) return id
  const path = relative(rootDir, id)
  return path.startsWith("..") || isAbsolute(path) ? id : path.split(sep).join("/")
}

const escapeHtml = (text: string): string =>
  text.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]!)

const STYLE = `
:root { --app: #f5f4f2; --panel: #fffefc; --hover: #f6f5f3; --active: #f0efee; --field: #f9f7f6; --line: #e8e6e5; --line-strong: #dedcdb; --fg: #222120; --fg-2: #5b5956; --fg-3: #7e7c79; --accent: #db5e29; --green: #2b8d52; --red: #cf4445; color-scheme: light; }
@media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) { --app: #121110; --panel: #191817; --hover: #21201f; --active: #252423; --field: #1d1c1b; --line: #272725; --line-strong: #2f2e2d; --fg: #f8f6f4; --fg-2: #a3a09d; --fg-3: #74726e; --accent: #ff8a4a; --green: #60b780; --red: #eb635e; color-scheme: dark; } }
:root[data-theme="dark"] { --app: #121110; --panel: #191817; --hover: #21201f; --active: #252423; --field: #1d1c1b; --line: #272725; --line-strong: #2f2e2d; --fg: #f8f6f4; --fg-2: #a3a09d; --fg-3: #74726e; --accent: #ff8a4a; --green: #60b780; --red: #eb635e; color-scheme: dark; }
* { box-sizing: border-box; }
html, body { height: 100%; margin: 0; }
body { display: grid; grid-template-columns: 16rem 20rem 1fr; background: var(--panel); color: var(--fg); font: 0.8125rem/1.45 Inter, system-ui, sans-serif; -webkit-font-smoothing: antialiased; }
body > * { min-width: 0; overflow: auto; padding: 0.375rem 0; border-right: 1px solid var(--line); }
body > :last-child { border-right: 0; }
h1, h2 { margin: 0; padding: 0.375rem 1rem; font-size: 0.75rem; font-weight: 500; color: var(--fg-3); }
form { display: flex; gap: 0.375rem; margin: 0.25rem 0.375rem 0.5rem; }
input[type="search"] { flex: 1; min-width: 0; height: 1.5rem; padding: 0 0.5rem; border: 0; border-radius: 6px; background: var(--field); box-shadow: inset 0 0 0 1px var(--line); color: var(--fg); font: inherit; font-size: 0.75rem; }
button { height: 1.5rem; padding: 0 0.5rem; border: 0; border-radius: 6px; background: transparent; box-shadow: inset 0 0 0 1px var(--line-strong); color: var(--fg-2); font: inherit; font-size: 0.75rem; font-weight: 500; cursor: pointer; }
button:hover { background: var(--hover); color: var(--fg); }
input:focus-visible, button:focus-visible, a:focus-visible { outline: none; box-shadow: inset 0 0 0 2px var(--accent); }
.toggle { display: flex; gap: 0.125rem; margin: 0 0.375rem 0.5rem; }
.toggle a { display: inline-flex; align-items: center; height: 1.5rem; padding: 0 0.5rem; border-radius: 6px; color: var(--fg-3); font-size: 0.75rem; font-weight: 500; text-decoration: none; }
.toggle a:hover { background: var(--hover); color: var(--fg); }
.toggle a[aria-current="true"] { background: var(--active); color: var(--fg); }
ul { margin: 0; padding: 0 0.375rem; list-style: none; }
li a { display: block; padding: 0.25rem 0.625rem; border-radius: 6px; color: var(--fg-2); text-decoration: none; overflow-wrap: anywhere; font: 0.75rem 'JetBrains Mono', ui-monospace, monospace; }
li a:hover { background: var(--hover); color: var(--fg); }
li a[aria-current="true"] { background: var(--active); color: var(--fg); }
.chain li { display: flex; align-items: center; gap: 0.75rem; min-height: 2rem; padding: 0.25rem 0.625rem; border-radius: 6px; }
.chain li:hover { background: var(--hover); }
.chain li a { flex: 1; min-width: 0; padding: 0; color: var(--fg); font-size: 0.8125rem; font-weight: 500; }
.chain li a:hover { background: none; }
.chain .meta { flex: none; color: var(--fg-3); font: 0.75rem 'JetBrains Mono', ui-monospace, monospace; }
.diff { padding: 0; }
.diff section { margin: 0 0 1rem; scroll-margin-top: 0.5rem; }
.diff section:target h2 { color: var(--accent); }
pre { margin: 0; padding: 0.25rem 0; overflow: auto; font: 0.75rem/1.25rem 'JetBrains Mono', ui-monospace, monospace; }
pre span { display: block; padding: 0 1rem; white-space: pre-wrap; overflow-wrap: anywhere; }
.add { background: color-mix(in srgb, var(--green) 10%, transparent); }
.del { background: color-mix(in srgb, var(--red) 10%, transparent); }
.gap { color: var(--fg-3); }
.notice { margin: 0; padding: 0.5rem 1rem; color: var(--fg-3); }
`

interface Place {
  file?: string
  target: BuildTarget
  q: string
  theme?: string
}

const href = (place: Place): string => {
  const params = new URLSearchParams()
  if (place.file !== undefined) params.set("file", place.file)
  params.set("target", place.target)
  if (place.q) params.set("q", place.q)
  if (place.theme) params.set("theme", place.theme)
  return `?${params}`
}

function hunks(lines: DiffLine[]): string {
  const keep = new Set<number>()
  lines.forEach((line, index) => {
    if (line.kind === "same") return
    for (let at = Math.max(0, index - CONTEXT); at <= Math.min(lines.length - 1, index + CONTEXT); at++) keep.add(at)
  })
  const rows: string[] = []
  let skipped = false
  lines.forEach((line, index) => {
    if (!keep.has(index)) {
      if (!skipped) rows.push(`<span class="gap">…</span>`)
      skipped = true
      return
    }
    skipped = false
    const mark = line.kind === "add" ? "+" : line.kind === "del" ? "-" : " "
    rows.push(`<span class="${line.kind}">${mark} ${escapeHtml(line.text)}</span>`)
  })
  return rows.join("")
}

function page(rootDir: string, store: InspectStore, place: Place, entry: InspectEntry | undefined): string {
  const names = [...store.values()]
    .filter((item) => item.target === place.target)
    .map((item) => inspectName(item.id, rootDir))
    .filter((name) => name.toLowerCase().includes(place.q.toLowerCase()))
    .sort()
  const selected = place.file
  const list = names.length
    ? names
        .map(
          (name) =>
            `<li><a href="${escapeHtml(href({ ...place, file: name }))}"${name === selected ? ` aria-current="true"` : ""}>${escapeHtml(name)}</a></li>`,
        )
        .join("")
    : `<li class="notice">${store.size ? "No module matches" : "No module recorded yet"}</li>`
  const hidden = [
    selected === undefined ? "" : `<input type="hidden" name="file" value="${escapeHtml(selected)}">`,
    `<input type="hidden" name="target" value="${place.target}">`,
    place.theme ? `<input type="hidden" name="theme" value="${escapeHtml(place.theme)}">` : "",
  ].join("")
  const toggle = (["client", "server"] as const)
    .map(
      (target) =>
        `<a href="${escapeHtml(href({ ...place, target }))}"${target === place.target ? ` aria-current="true"` : ""}>${target}</a>`,
    )
    .join("")
  let chain = `<p class="notice">Select a module</p>`
  let diff = ""
  if (entry) {
    const items = [
      `<li><span>Input</span><span class="meta">${escapeHtml(entry.loader)} · ${entry.input.length} chars</span></li>`,
    ]
    const sections: string[] = []
    let before = entry.input
    entry.steps.forEach((step, index) => {
      items.push(
        `<li><a href="#step-${index}">${escapeHtml(step.name)}</a><span class="meta">${escapeHtml(step.loader)} · ${step.ms.toFixed(1)} ms</span></li>`,
      )
      const lines = diffLines(before, step.code)
      const changed = lines.some((line) => line.kind !== "same")
      sections.push(
        `<section id="step-${index}"><h2>${escapeHtml(step.name)} · ${escapeHtml(step.loader)} · ${step.ms.toFixed(1)} ms</h2>${changed ? `<pre>${hunks(lines)}</pre>` : `<p class="notice">No change</p>`}</section>`,
      )
      before = step.code
    })
    chain = `<h2>${escapeHtml(selected ?? "")}</h2><ul>${items.join("")}</ul>${entry.steps.length ? "" : `<p class="notice">No step changed this module</p>`}`
    diff = sections.join("")
  }
  return `<!doctype html><html lang="en"${place.theme ? ` data-theme="${escapeHtml(place.theme)}"` : ""}><head><meta charset="utf-8"><title>Inspect</title><style>${STYLE}</style></head><body><aside class="side"><h1>Modules</h1><form method="get">${hidden}<input type="search" name="q" value="${escapeHtml(place.q)}" placeholder="Filter" aria-label="Filter modules"><button type="submit">Filter</button></form><nav class="toggle">${toggle}</nav><ul>${list}</ul></aside><nav class="chain">${chain}</nav><main class="diff">${diff}</main></body></html>`
}

const PLAIN: Record<string, string> = {
  "cache-control": "no-store",
  "x-content-type-options": "nosniff",
  "content-type": "text/plain; charset=utf-8",
}
const HTML: Record<string, string> = {
  ...PLAIN,
  "content-type": "text/html; charset=utf-8",
  "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'",
}

export const INSPECT_OFF = "Transform recording is off; start hamur dev with --debug or set devServer.inspect"

/** `GET <baseURL>_hamur/inspect`; `file` is looked up among the recorded modules and never opened. `undefined` store is recording off. */
export function inspectResponse(store: InspectStore | undefined, request: Request, rootDir: string): Response {
  if (!store) return new Response(INSPECT_OFF, { status: 404, headers: PLAIN })
  const root = realPath(rootDir)
  const { searchParams } = new URL(request.url)
  const target = searchParams.get("target") ?? "client"
  if (target !== "client" && target !== "server")
    return new Response(`target must be "client" or "server" (got ${JSON.stringify(target)})`, {
      status: 400,
      headers: PLAIN,
    })
  const file = searchParams.get("file") ?? undefined
  const theme = searchParams.get("theme")
  const place: Place = {
    ...(file === undefined ? {} : { file }),
    target,
    q: searchParams.get("q") ?? "",
    ...(theme === "light" || theme === "dark" ? { theme } : {}),
  }
  let entry: InspectEntry | undefined
  if (file !== undefined) {
    entry = [...store.values()].find((item) => item.target === target && inspectName(item.id, root) === file)
    if (!entry)
      return new Response(`No recorded module ${JSON.stringify(file)} for the ${target} build`, {
        status: 404,
        headers: PLAIN,
      })
  }
  return new Response(page(root, store, place, entry), { headers: HTML })
}
