import { expect, test } from "bun:test"
import { auditSnapshot, countBySeverity, snippetOf, type AuditElement } from "./audit-model.ts"

const node = (tag: string, attrs: Record<string, string> = {}, rest: Partial<AuditElement> = {}): AuditElement => ({
  ref: 0,
  tag,
  attrs,
  name: "",
  labelled: false,
  top: 2000,
  width: 0,
  height: 0,
  naturalWidth: 0,
  naturalHeight: 0,
  ...rest,
})
const snapshot = (...elements: AuditElement[]) => ({
  viewportHeight: 800,
  elements: elements.map((element, ref) => ({ ...element, ref })),
})
const page = (...elements: AuditElement[]) => snapshot(node("html", { lang: "en" }), ...elements)
const rules = (elements: AuditElement[]) => auditSnapshot(page(...elements)).map((finding) => finding.rule)

test("an <img> without alt gives exactly one finding, pointing at it", () => {
  const hero = node("img", { src: "/hero.webp", width: "1600", height: "900" }, { source: "app/pages/index.tsx:14:7" })
  const findings = auditSnapshot(
    page(node("p"), hero, node("img", { src: "/ok.png", alt: "", width: "10", height: "10" })),
  )
  expect(findings).toEqual([
    {
      rule: "img-alt",
      severity: "error",
      title: "Image without alt text",
      hint: 'Add alt="", or a description if the image carries meaning.',
      ref: 2,
      snippet: '<img src="/hero.webp" width="1600" height="900">',
      source: { file: "app/pages/index.tsx", line: 14, column: 7 },
    },
  ])
})

test("an empty alt is a decision, not a finding", () => {
  expect(rules([node("img", { alt: "", width: "1", height: "1" })])).toEqual([])
})

test("images without width or height, lazy above the fold, and shown at under half their size", () => {
  expect(rules([node("img", { alt: "a", height: "9" })])).toEqual(["img-size"])
  expect(rules([node("img", { alt: "a", width: "1", height: "1", loading: "lazy" }, { top: 100 })])).toEqual([
    "img-lazy-above-fold",
  ])
  expect(rules([node("img", { alt: "a", width: "1", height: "1", loading: "lazy" }, { top: 900 })])).toEqual([])
  const big = { naturalWidth: 1600, naturalHeight: 900 }
  expect(rules([node("img", { alt: "a", width: "1", height: "1" }, { width: 799, height: 449, ...big })])).toEqual([
    "img-oversized",
  ])
  expect(rules([node("img", { alt: "a", width: "1", height: "1" }, { width: 800, height: 450, ...big })])).toEqual([])
  expect(rules([node("img", { alt: "a", width: "1", height: "1" }, { width: 0, height: 0, ...big })])).toEqual([])
})

test("links and buttons need a name; an icon-only one is named by aria-label", () => {
  expect(rules([node("a", { href: "/x" }), node("button"), node("div", { role: "button" })])).toEqual([
    "link-name",
    "button-name",
    "button-name",
  ])
  expect(
    rules([
      node("a", { href: "/x" }, { name: "Home" }),
      node("button", { "aria-label": "Close" }, { name: "Close" }),
      node("a", { name: "anchor" }),
    ]),
  ).toEqual([])
})

test("inputs, selects and textareas need a label, except the kinds that carry their own", () => {
  expect(rules([node("input", { type: "text" }), node("input"), node("select"), node("textarea")])).toEqual([
    "input-label",
    "input-label",
    "input-label",
    "input-label",
  ])
  expect(
    rules([
      node("input", { type: "hidden" }),
      node("input", { type: "submit" }),
      node("input", { type: "text" }, { labelled: true }),
    ]),
  ).toEqual([])
})

test("a page without lang, a skipped heading level, a repeated id, tabindex above 0 and an unmuted autoplay", () => {
  const findings = auditSnapshot(
    snapshot(
      node("html"),
      node("h1"),
      node("h3"),
      node("h2"),
      node("div", { id: "a" }),
      node("div", { id: "a" }),
      node("div", { tabindex: "2" }),
      node("div", { tabindex: "0" }),
      node("video", { autoplay: "" }),
      node("video", { autoplay: "", muted: "" }),
    ),
  )
  expect(findings.map(({ rule, ref }) => [rule, ref])).toEqual([
    ["html-lang", 0],
    ["heading-skip", 2],
    ["duplicate-id", 5],
    ["tabindex-positive", 6],
    ["media-autoplay", 8],
  ])
  expect(findings[1]!.hint).toBe("Use an h2 between h1 and h3.")
  expect(countBySeverity(findings)).toEqual({ error: 2, warning: 3 })
})

test("a page that follows the rules has no findings", () => {
  expect(
    rules([
      node("h1"),
      node("h2"),
      node("a", { href: "/" }, { name: "Home" }),
      node(
        "img",
        { alt: "x", width: "10", height: "10" },
        { width: 10, height: 10, naturalWidth: 10, naturalHeight: 10 },
      ),
    ]),
  ).toEqual([])
})

test("snippetOf writes the opening tag and cuts a long one", () => {
  expect(snippetOf({ tag: "input", attrs: { type: "checkbox", checked: "" } })).toBe('<input type="checkbox" checked>')
  const long = snippetOf({ tag: "div", attrs: { class: "x".repeat(300) } })
  expect(long.length).toBe(120)
  expect(long.endsWith("…>")).toBe(true)
})
