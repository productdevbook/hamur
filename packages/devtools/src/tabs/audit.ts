import { defineDevtoolsApp } from "hamur/app"
import { element, pill, UI } from "../panel/ui.ts"
import { sourceLink } from "../source-link.ts"
import {
  auditSnapshot,
  countBySeverity,
  type AuditElement,
  type AuditFinding,
  type AuditSeverity,
  type AuditSnapshot,
} from "./audit-model.ts"

const SELECTOR =
  "html, img, a, button, [role=button], input, select, textarea, h1, h2, h3, h4, h5, h6, [id], [tabindex], video, audio"
const OUTLINE =
  "position:fixed;box-sizing:border-box;pointer-events:none;z-index:2147483646;border:2px solid #ff8a4a;background:rgba(255,138,74,.14)"

type Filter = "all" | AuditSeverity
const FILTERS: Array<[Filter, string]> = [
  ["all", "All"],
  ["error", "Errors"],
  ["warning", "Warnings"],
]

const keyOf = (finding: AuditFinding): string => `${finding.ref}:${finding.rule}`

const textOf = (node: Element): string => (node.textContent ?? "").trim()

function referencedText(doc: Document, ids: string | null): string {
  return (ids ?? "")
    .split(/\s+/)
    .map((id) => {
      const target = id ? doc.getElementById(id) : null
      return target ? textOf(target) : ""
    })
    .join(" ")
    .trim()
}

function nameOf(doc: Document, node: Element): string {
  const label = node.getAttribute("aria-label")?.trim()
  if (label) return label
  const referenced = referencedText(doc, node.getAttribute("aria-labelledby"))
  if (referenced) return referenced
  const text = textOf(node)
  if (text) return text
  const image = node.querySelector("img[alt]:not([alt=''])")?.getAttribute("alt")?.trim()
  return image || node.getAttribute("title")?.trim() || ""
}

function isLabelled(doc: Document, node: Element): boolean {
  if (
    node.getAttribute("aria-label")?.trim() ||
    node.getAttribute("title")?.trim() ||
    referencedText(doc, node.getAttribute("aria-labelledby"))
  )
    return true
  return ((node as HTMLInputElement).labels?.length ?? 0) > 0
}

/** Reads the facts the rules need from the page's document; `nodes[ref]` is the live element of each snapshot entry. */
function snapshotPage(doc: Document, win: Window): { snapshot: AuditSnapshot; nodes: Element[] } {
  const nodes = Array.from(doc.querySelectorAll(SELECTOR)).filter((node) => !node.closest("hamur-devtools"))
  const elements = nodes.map((node, ref): AuditElement => {
    const rect = node.getBoundingClientRect()
    const attrs: Record<string, string> = {}
    for (const { name, value } of Array.from(node.attributes)) attrs[name] = value
    const image = node as HTMLImageElement
    const source = node.closest("[data-hamur-src]")?.getAttribute("data-hamur-src")
    return {
      ref,
      tag: node.localName,
      attrs,
      name: nameOf(doc, node),
      labelled: isLabelled(doc, node),
      top: rect.top + win.scrollY,
      width: rect.width,
      height: rect.height,
      naturalWidth: node.localName === "img" && image.complete ? image.naturalWidth : 0,
      naturalHeight: node.localName === "img" && image.complete ? image.naturalHeight : 0,
      ...(source ? { source } : {}),
    }
  })
  return { snapshot: { viewportHeight: win.innerHeight, elements }, nodes }
}

function findingElement(finding: AuditFinding, selected: boolean, onHighlight: () => void): HTMLElement {
  const dot = element("span", {
    className: `flex-none size-2 rounded-full ${finding.severity === "error" ? "bg-red" : "bg-amber"}`,
  })
  const button = element("button", { type: "button", className: UI.button, onclick: onHighlight }, "Highlight")
  button.dataset.highlight = ""
  const actions = element("div", { className: "flex gap-1.5 pl-4" }, button)
  const head = element(
    "div",
    { className: "flex items-center gap-2" },
    dot,
    element("span", { className: "text-sm font-medium" }, finding.title),
    element("span", { className: "flex-1" }),
  )
  if (finding.source) {
    head.append(
      element(
        "span",
        { className: "min-w-0 truncate font-mono text-xs text-fg-3" },
        sourceLink(finding.source.file, finding.source.line, finding.source.column),
      ),
    )
  }
  const card = element(
    "div",
    { className: `flex flex-col gap-2 mx-1.5 px-2.5 py-3 rounded-lg ${selected ? "bg-active" : ""}` },
    head,
    element("code", { className: "pl-4 text-xs font-mono text-fg-3 break-all" }, finding.snippet),
    element("span", { className: "pl-4 text-sm text-fg-2" }, finding.hint),
    actions,
  )
  card.dataset.finding = finding.rule
  card.dataset.ref = String(finding.ref)
  card.dataset.severity = finding.severity
  return card
}

export default defineDevtoolsApp({
  init(canvas, ctx) {
    if (!ctx.page) {
      const config = JSON.parse(document.getElementById("hamur-devtools-config")!.textContent!) as {
        shortcut: string | false
      }
      canvas.append(
        element(
          "p",
          { className: UI.notice },
          `Open this tab from the app page${config.shortcut === false ? "" : ` (${config.shortcut})`}`,
        ),
      )
      return
    }
    const page = ctx.page
    const doc = window.parent.document
    const win = window.parent
    canvas.className = "flex flex-col flex-1 min-h-0"
    let findings: AuditFinding[] = []
    let nodes: Element[] = []
    let filter: Filter = "all"
    let selected: string | undefined
    let outline: HTMLElement | undefined

    const clear = () => {
      outline?.remove()
      outline = undefined
    }
    const highlight = (finding: AuditFinding) => {
      const node = nodes[finding.ref]
      if (!node?.isConnected) return
      clear()
      node.scrollIntoView({ block: "center", inline: "nearest" })
      const rect = node.getBoundingClientRect()
      outline = doc.createElement("div")
      outline.dataset.hamurAuditOutline = ""
      outline.style.cssText = `${OUTLINE};left:${rect.left}px;top:${rect.top}px;width:${rect.width}px;height:${rect.height}px`
      doc.body.append(outline)
    }

    const path = element("span", { className: "font-mono text-xs text-fg-3" })
    path.dataset.path = ""
    const run = element("button", { type: "button", className: UI.button }, "Run again")
    run.dataset.run = ""
    const pills = element("div", { className: "flex items-center gap-0.5" })
    canvas.append(element("div", { className: UI.strip }, pills, element("span", { className: "flex-1" }), path, run))
    const list = element("div", { className: "flex-1 min-h-0 overflow-auto pt-1.5 pb-2" })
    canvas.append(list)

    const paint = () => {
      const counts = countBySeverity(findings)
      const total: Record<Filter, number> = { all: findings.length, error: counts.error, warning: counts.warning }
      pills.replaceChildren(
        ...FILTERS.map(([name, label]) => {
          const button = element(
            "button",
            { type: "button", className: pill(filter === name), onclick: () => ((filter = name), paint()) },
            label,
            element("span", { className: filter === name ? "text-fg-3" : "text-fg-4" }, String(total[name])),
          )
          button.dataset.filter = name
          return button
        }),
      )
      ctx.setBadge(findings.length ? String(findings.length) : undefined)
      const shown = findings.filter(({ severity }) => filter === "all" || severity === filter)
      if (!shown.length)
        return void list.replaceChildren(
          element(
            "p",
            { className: UI.notice },
            findings.length ? "No findings of this kind" : "No findings on this page",
          ),
        )
      list.replaceChildren(
        ...shown.map((finding) =>
          findingElement(finding, selected === keyOf(finding), () => {
            selected = keyOf(finding)
            highlight(finding)
            paint()
          }),
        ),
      )
    }

    const audit = () => {
      clear()
      selected = undefined
      const read = snapshotPage(doc, win)
      nodes = read.nodes
      findings = auditSnapshot(read.snapshot)
      path.textContent = page.router.current().path
      paint()
    }
    run.addEventListener("click", audit)
    audit()
    return clear
  },
})
