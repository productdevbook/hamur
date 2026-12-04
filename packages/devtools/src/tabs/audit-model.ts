import { parseLocation, type SourceLocation } from "../locator.ts"

export type AuditSeverity = "error" | "warning"

/** One element of the page as the rules read it; `ref` is its index in the list the snapshot was made from. */
export interface AuditElement {
  ref: number
  tag: string
  attrs: Record<string, string>
  /** The accessible name: `aria-label`, `aria-labelledby`, the text, an inner image's `alt`, or `title`. */
  name: string
  /** Whether a `<label>`, `aria-label`, `aria-labelledby` or `title` names a form control. */
  labelled: boolean
  /** Distance from the top of the document, in CSS pixels. */
  top: number
  width: number
  height: number
  naturalWidth: number
  naturalHeight: number
  /** `data-hamur-src` of the nearest element that has one. */
  source?: string
}

export interface AuditSnapshot {
  viewportHeight: number
  elements: AuditElement[]
}

export interface AuditFinding {
  rule: string
  severity: AuditSeverity
  title: string
  hint: string
  ref: number
  snippet: string
  source?: SourceLocation
}

const SNIPPET_LIMIT = 120
const CONTROLS_WITHOUT_LABEL = new Set(["hidden", "submit", "reset", "button", "image"])

/** The opening tag of an element as the finding shows it, cut at 120 characters. */
export function snippetOf(element: Pick<AuditElement, "tag" | "attrs">): string {
  const attrs = Object.entries(element.attrs)
    .map(([name, value]) => (value === "" ? ` ${name}` : ` ${name}="${value}"`))
    .join("")
  const text = `<${element.tag}${attrs}>`
  return text.length > SNIPPET_LIMIT ? `${text.slice(0, SNIPPET_LIMIT - 2)}…>` : text
}

const has = (element: AuditElement, name: string): boolean => Object.hasOwn(element.attrs, name)

interface Rule {
  id: string
  severity: AuditSeverity
  title: string
  hint: (element: AuditElement) => string
  matches(element: AuditElement, snapshot: AuditSnapshot): boolean
}

const isHeading = (element: AuditElement): boolean => /^h[1-6]$/.test(element.tag)

const RULES: Rule[] = [
  {
    id: "html-lang",
    severity: "error",
    title: "Page without a language",
    hint: () => 'Set lang on <html>, as in <html lang="en">.',
    matches: (element) => element.tag === "html" && !element.attrs.lang?.trim(),
  },
  {
    id: "img-alt",
    severity: "error",
    title: "Image without alt text",
    hint: () => 'Add alt="", or a description if the image carries meaning.',
    matches: (element) => element.tag === "img" && !has(element, "alt"),
  },
  {
    id: "img-size",
    severity: "warning",
    title: "Image without width and height",
    hint: () => "Set width and height so the page does not shift while the image loads.",
    matches: (element) => element.tag === "img" && (!has(element, "width") || !has(element, "height")),
  },
  {
    id: "img-lazy-above-fold",
    severity: "warning",
    title: "Lazy image above the fold",
    hint: () => 'Drop loading="lazy" on images visible at load.',
    matches: (element, snapshot) =>
      element.tag === "img" && element.attrs.loading === "lazy" && element.top < snapshot.viewportHeight,
  },
  {
    id: "img-oversized",
    severity: "warning",
    title: "Image larger than it is shown",
    hint: (element) =>
      `The file is ${element.naturalWidth}×${element.naturalHeight} and is shown at ${Math.round(element.width)}×${Math.round(element.height)}; serve a smaller file or a srcset.`,
    matches: (element) =>
      element.tag === "img" &&
      element.width > 0 &&
      element.naturalWidth > 0 &&
      element.width * 2 < element.naturalWidth &&
      element.height * 2 < element.naturalHeight,
  },
  {
    id: "link-name",
    severity: "error",
    title: "Link without a name",
    hint: () => "Give the link text, or aria-label when it holds only an icon.",
    matches: (element) => element.tag === "a" && has(element, "href") && element.name === "",
  },
  {
    id: "button-name",
    severity: "error",
    title: "Button without a name",
    hint: () => "Give the button text, or aria-label when it holds only an icon.",
    matches: (element) => (element.tag === "button" || element.attrs.role === "button") && element.name === "",
  },
  {
    id: "input-label",
    severity: "error",
    title: "Input without a label",
    hint: () => "Wrap it in a <label>, point a <label for> at its id, or set aria-label.",
    matches: (element) =>
      (element.tag === "input"
        ? !CONTROLS_WITHOUT_LABEL.has((element.attrs.type ?? "text").toLowerCase())
        : element.tag === "select" || element.tag === "textarea") && !element.labelled,
  },
  {
    id: "tabindex-positive",
    severity: "warning",
    title: "tabindex above 0",
    hint: () => 'Use tabindex="0" or "-1"; a positive value breaks the natural focus order.',
    matches: (element) => Number.parseInt(element.attrs.tabindex ?? "", 10) > 0,
  },
  {
    id: "media-autoplay",
    severity: "warning",
    title: "Media plays on its own",
    hint: () => "Remove autoplay, or mute the media and let the visitor start the sound.",
    matches: (element) =>
      (element.tag === "video" || element.tag === "audio") && has(element, "autoplay") && !has(element, "muted"),
  },
]

const level = (element: AuditElement): number => Number(element.tag.slice(1))

/** The findings of the Hamur-written rules on a snapshot of the page, in document order and then rule order. */
export function auditSnapshot(snapshot: AuditSnapshot): AuditFinding[] {
  const found: Array<{ order: number; finding: AuditFinding }> = []
  const add = (
    element: AuditElement,
    rule: number,
    id: string,
    severity: AuditSeverity,
    title: string,
    hint: string,
  ) => {
    const source = parseLocation(element.source)
    found.push({
      order: element.ref * 100 + rule,
      finding: {
        rule: id,
        severity,
        title,
        hint,
        ref: element.ref,
        snippet: snippetOf(element),
        ...(source ? { source } : {}),
      },
    })
  }
  for (const element of snapshot.elements) {
    RULES.forEach((rule, index) => {
      if (rule.matches(element, snapshot)) add(element, index, rule.id, rule.severity, rule.title, rule.hint(element))
    })
  }
  const seen = new Set<string>()
  for (const element of snapshot.elements) {
    const id = element.attrs.id
    if (id === undefined || id === "") continue
    if (seen.has(id))
      add(
        element,
        RULES.length,
        "duplicate-id",
        "error",
        "Duplicate id",
        `The id "${id}" is already used earlier on the page; ids must be unique.`,
      )
    seen.add(id)
  }
  let previous = 0
  for (const element of snapshot.elements.filter(isHeading)) {
    if (previous > 0 && level(element) > previous + 1)
      add(
        element,
        RULES.length + 1,
        "heading-skip",
        "warning",
        "Heading level skipped",
        `Use an h${previous + 1} between h${previous} and h${level(element)}.`,
      )
    previous = level(element)
  }
  return found.sort((a, b) => a.order - b.order).map(({ finding }) => finding)
}

/** How many findings of each severity there are. */
export function countBySeverity(findings: readonly AuditFinding[]): { error: number; warning: number } {
  return {
    error: findings.filter(({ severity }) => severity === "error").length,
    warning: findings.filter(({ severity }) => severity === "warning").length,
  }
}
