import type { HydrationMismatch } from "hamur/adapter/dev"

const CODES = /^(NG0(?:500|501|502|509)): During hydration/
const MARKER = "<-- AT THIS LOCATION"
const HOST = "hamur-app"
const FOOTER_COMPONENT = /check the "([^"]+)" component/
const MORE = / Find more at \S+$/
const OPENING = /^\s*<([a-z][\w-]*)((?:\s+[^\s=<>]+="[^"]*")*)>/
const ATTRIBUTE = /([^\s=<>]+)="([^"]*)"/g

/** The parts of an element `angularMismatch` reads, so a test can pass a plain object tree. */
export interface MismatchElement {
  readonly localName: string
  readonly id?: string
  readonly parentElement: MismatchElement | null
  readonly children: ArrayLike<MismatchElement>
  getAttribute(name: string): string | null
  querySelectorAll(selector: string): ArrayLike<MismatchElement>
}

const reported = new WeakSet<object>()

const paragraphs = (message: string) => message.split("\n\n").map((part) => part.replace(/^\n+/, ""))

function after(parts: string[], label: string): string | undefined {
  const index = parts.indexOf(label)
  return index < 0 ? undefined : parts[index + 1]?.trimEnd()
}

function afterHeader(parts: string[]): string | undefined {
  const next = parts[1]
  return next?.includes(MARKER) ? next.trimEnd() : undefined
}

// Angular's describeRNode shows an attribute value without whitespace, cut at 50 characters.
const shorten = (value: string) => {
  const flat = value.replace(/\s+/g, "")
  return flat.length > 50 ? `${flat.slice(0, 49)}…` : flat
}

function step(element: MismatchElement): string {
  const same = Array.from(element.parentElement?.children ?? []).filter(
    (child) => child.localName === element.localName,
  )
  return same.length > 1 ? `${element.localName}:nth-of-type(${same.indexOf(element) + 1})` : element.localName
}

function pathOf(root: MismatchElement, element: MismatchElement): string {
  const chain: MismatchElement[] = []
  for (let current: MismatchElement | null = element; current && current !== root; current = current.parentElement)
    chain.unshift(current)
  return [root.id ? `#${root.id}` : root.localName, ...chain.map(step)].join(" > ")
}

function describes(element: MismatchElement, tag: string, attributes: string): boolean {
  if (element.localName !== tag) return false
  for (const [, name, value] of attributes.matchAll(ATTRIBUTE)) {
    const actual = element.getAttribute(name!)
    if (actual === null || shorten(actual) !== value) return false
  }
  return true
}

/** The element on the marker line of Angular's "actual" outline, or its parent when the marker is on a text or comment node. */
function locate(root: MismatchElement, actual: string): MismatchElement | undefined {
  const lines = actual.split("\n")
  const at = lines.findIndex((line) => line.includes(MARKER))
  if (at < 0) return undefined
  const own = OPENING.exec(lines[at]!)
  const parent = at > 0 ? OPENING.exec(lines[0]!) : null
  const wanted = own ?? parent
  if (!wanted) return undefined
  const [, tag, attributes] = wanted
  const found = Array.from(root.querySelectorAll(tag!)).find(
    (element) =>
      !reported.has(element) &&
      describes(element, tag!, attributes!) &&
      (!own || !parent || element.parentElement?.localName === parent[1]),
  )
  if (found) reported.add(found)
  return found
}

/** The first element whose component class is `name`, through the `ng` debug global of a development build. */
function hostOf(root: MismatchElement, name: string): MismatchElement | undefined {
  const ng = (globalThis as { ng?: { getComponent?(element: unknown): { constructor: { name: string } } | null } }).ng
  const read = ng?.getComponent
  if (!read) return undefined
  return Array.from(root.querySelectorAll("*")).find((element) => read(element)?.constructor.name === name)
}

/**
 * The report of a hydration mismatch Angular detected (NG0500, NG0501, NG0502 and NG0509 of the hydration, read from
 * the message alone); any other error, a serialization error included, is `undefined`. `root` holds `<hamur-app>`; without it
 * the report has Angular's outlines and the path of the app host.
 */
export function angularMismatch(
  error: unknown,
  route: string,
  root: MismatchElement | undefined = typeof document === "undefined"
    ? undefined
    : ((document.querySelector(HOST)?.parentElement ?? undefined) as MismatchElement | undefined),
): HydrationMismatch | undefined {
  if (!(error instanceof Error)) return undefined
  const code = CODES.exec(error.message)?.[1]
  if (!code) return undefined
  const parts = paragraphs(error.message)
  const named = FOOTER_COMPONENT.exec(error.message)?.[1]
  const client =
    after(parts, "Angular expected this DOM:") ?? (code === "NG0502" ? afterHeader(parts) : undefined) ?? ""
  const server = after(parts, "Actual DOM is:") ?? (code === "NG0501" ? afterHeader(parts) : undefined) ?? ""
  const element = root && ((server ? locate(root, server) : undefined) ?? (named ? hostOf(root, named) : undefined))
  return {
    component: named ?? route,
    path: root && element ? pathOf(root, element) : `#__hamur > ${HOST}`,
    server,
    client,
    reason: parts[0]!.split("\n")[0]!.replace(MORE, ""),
  }
}
