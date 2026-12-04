import { expect, test } from "bun:test"
import { angularMismatch, type MismatchElement } from "./hydration.ts"

// The messages are those of @angular/core 22.3.2 in development mode, as `RuntimeError` formats them, ending with the error page link.
const FOOTER = (name?: string) =>
  `To fix this problem:\n  * check ${name ? `the "${name}"` : "corresponding"} component for hydration-related issues\n  * check to see if your template has valid HTML structure\n  * check if there are any third-party scripts that manipulate the DOM. More info: https://angular.dev/guide/hydration#third-party-scripts-with-dom-manipulation\n  * or skip hydration by adding the \`ngSkipHydration\` attribute to its host node in a template\n\n`
const NOTE =
  "Note: attributes are only displayed to better represent the DOM but have no effect on hydration mismatches.\n\n"
const find = (code: string) => ` Find more at https://angular.dev/errors/${code}`

const EXPECTED = "<hamur-app>\n  …\n  <section>…</section>  <-- AT THIS LOCATION\n  …\n</hamur-app>"
const ACTUAL = '<hamur-app class="x">\n  <h1>…</h1>\n  <p id="a">…</p>  <-- AT THIS LOCATION\n  …\n</hamur-app>'

const NG0500 =
  "NG0500: During hydration Angular expected <section> but found <p>.\n\n" +
  `Angular expected this DOM:\n\n${EXPECTED}\n\n` +
  `Actual DOM is:\n\n${ACTUAL}\n\n` +
  NOTE +
  FOOTER("Clock") +
  find("NG0500")

const NG0501 =
  "NG0501: During hydration Angular expected more sibling nodes to be present.\n\n" +
  `Actual DOM is:\n\n${ACTUAL}\n\n` +
  FOOTER() +
  find("NG0501")

const NG0502 =
  "NG0502: During hydration, Angular expected an element to be present at this location.\n\n" +
  `${EXPECTED}\n\n` +
  FOOTER() +
  find("NG0502")

const NG0502_SERIALIZATION =
  "NG0502: During serialization, Angular was unable to find an element in the DOM:\n\n" +
  `${EXPECTED}\n\n` +
  FOOTER() +
  find("NG0502")

const NG0502_LINE =
  'NG0502: During hydration Angular expected a "<p>" element inside <section>, but no matching DOM node was found. This usually means the client-rendered DOM no longer matches the server-rendered HTML.' +
  find("NG0502")

const NG0507 =
  "NG0507: Angular hydration logic detected that HTML content of this page was modified after it was produced during server side rendering. Make sure that there are no optimizations that remove comment nodes from HTML enabled on your CDN. Angular hydration relies on HTML produced by the server, including whitespaces and comment nodes." +
  find("NG0507")

const NG0509 =
  "NG0509: During hydration Angular was unable to locate a node using a recorded navigation path. This usually means the client-rendered DOM no longer matches the server-rendered HTML." +
  find("NG0509")

function element(localName: string, attributes: Record<string, string>, parent: MismatchElement | null, id?: string) {
  const children: MismatchElement[] = []
  const self: MismatchElement = {
    localName,
    ...(id ? { id } : {}),
    parentElement: parent,
    children,
    getAttribute: (name) => attributes[name] ?? null,
    querySelectorAll(): MismatchElement[] {
      return []
    },
  }
  ;(parent?.children as MismatchElement[] | undefined)?.push(self)
  return self
}

function page(tag = "p") {
  const root = element("div", {}, null, "__hamur")
  const host = element("hamur-app", { class: "x" }, root)
  element("h1", {}, host)
  const node = element(tag, { id: "a" }, host)
  const all = [host, ...Array.from(host.children)]
  ;(root as { querySelectorAll: MismatchElement["querySelectorAll"] }).querySelectorAll = (selector) =>
    selector === "*" ? all : all.filter((candidate) => candidate.localName === selector)
  return { root, node }
}

test("NG0500 with its outlines is a report; the element on the marker line gives the path", () => {
  const { root } = page()
  expect(angularMismatch(new Error(NG0500), "clock", root)).toEqual({
    component: "Clock",
    path: "#__hamur > hamur-app > p",
    server: ACTUAL,
    client: EXPECTED,
    reason: "NG0500: During hydration Angular expected <section> but found <p>.",
  })
})

test("an element that is not found gives the path of the app host, and a node is reported once", () => {
  const { root } = page("div")
  expect(angularMismatch(new Error(NG0500), "clock", root)?.path).toBe("#__hamur > hamur-app")
  const found = page()
  expect(angularMismatch(new Error(NG0500), "clock", found.root)?.path).toBe("#__hamur > hamur-app > p")
  expect(angularMismatch(new Error(NG0500), "clock", found.root)?.path).toBe("#__hamur > hamur-app")
})

test("NG0501 takes the actual outline as server and has no client", () => {
  expect(angularMismatch(new Error(NG0501), "clock", page().root)).toEqual({
    component: "clock",
    path: "#__hamur > hamur-app > p",
    server: ACTUAL,
    client: "",
    reason: "NG0501: During hydration Angular expected more sibling nodes to be present.",
  })
})

test("NG0502 of the hydration takes the block after the header as client; of the serialization it is no report", () => {
  expect(angularMismatch(new Error(NG0502), "clock", page().root)).toEqual({
    component: "clock",
    path: "#__hamur > hamur-app",
    server: "",
    client: EXPECTED,
    reason: "NG0502: During hydration, Angular expected an element to be present at this location.",
  })
  expect(angularMismatch(new Error(NG0502_SERIALIZATION), "clock", page().root)).toBeUndefined()
})

test("a one-line message has no outlines and its reason drops Angular's link", () => {
  const report = angularMismatch(new Error(NG0502_LINE), "clock", page().root)
  expect(report?.server).toBe("")
  expect(report?.client).toBe("")
  expect(report?.reason).toBe(
    'NG0502: During hydration Angular expected a "<p>" element inside <section>, but no matching DOM node was found. This usually means the client-rendered DOM no longer matches the server-rendered HTML.',
  )
})

test("NG0509 is a report", () => {
  expect(angularMismatch(new Error(NG0509), "clock", page().root)?.reason).toBe(
    "NG0509: During hydration Angular was unable to locate a node using a recorded navigation path. This usually means the client-rendered DOM no longer matches the server-rendered HTML.",
  )
})

test("NG0507, other errors and non-errors are no report", () => {
  expect(angularMismatch(new Error(NG0507), "clock", page().root)).toBeUndefined()
  expect(
    angularMismatch(new Error("NG0503: During serialization, Angular detected DOM nodes"), "clock"),
  ).toBeUndefined()
  expect(angularMismatch(new Error("boom"), "clock")).toBeUndefined()
  expect(angularMismatch(NG0500, "clock")).toBeUndefined()
})
