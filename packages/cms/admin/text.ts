import type { MdElement, MdNode } from "hamur/markdown"
import { componentName, safeUrl } from "../src/body.ts"
import { el } from "./dom.ts"
import { MARKS, normalized } from "../src/inline.ts"

/** The node each element an editable text was drawn with stands for; any other element in it came from the browser. */
export type Drawn = WeakMap<Node, MdElement>

/** The marks an element the browser made may stand for; of every other one only the text is read. */
const BROWSER_MARKS: Readonly<Record<string, string>> = {
  B: "strong",
  STRONG: "strong",
  I: "em",
  EM: "em",
  S: "del",
  STRIKE: "del",
  DEL: "del",
  CODE: "code",
}

const atomLabel = (node: MdElement): string => {
  const [, { alt, src }] = node
  if (node[0] === "img") return `Image: ${[alt, src].find((value) => typeof value === "string" && value !== "") ?? ""}`
  const text = node
    .slice(2)
    .filter((child) => typeof child === "string")
    .join("")
  return text === "" ? componentName(node[0]) : `${componentName(node[0])}: ${text}`
}

/** Whether `node`, drawn by `drawInline`, is edited as a whole. */
const isAtom = (node: MdElement | undefined): boolean => node !== undefined && !MARKS.has(node[0])

/** Draws inline nodes into `host`; `opens` says which of those edited as a whole open a form. */
export function drawInline(
  doc: Document,
  host: HTMLElement,
  nodes: readonly MdNode[],
  drawn: Drawn,
  opens: (node: MdElement) => boolean,
): void {
  const draw = (node: MdNode): Node => {
    // A soft break reads as a space; the host keeps white space, so it would show as a line of its own.
    if (typeof node === "string") return doc.createTextNode(node.replaceAll("\n", " "))
    const [tag, props, ...children] = node
    let element: HTMLElement
    if (MARKS.has(tag)) {
      element = el(doc, tag, {}, children.map(draw))
      if (tag === "a" && typeof props.href === "string" && safeUrl(props.href)) element.setAttribute("href", props.href)
    } else if (tag === "br") element = el(doc, "br")
    else
      element = el(
        doc,
        "span",
        {
          class: "cms-atom",
          contenteditable: "false",
          ...(opens(node) ? { role: "button", tabindex: "0", "aria-label": `Edit ${atomLabel(node)}` } : {}),
        },
        [atomLabel(node)],
      )
    drawn.set(element, node)
    return element
  }
  host.replaceChildren(...nodes.map(draw))
  const last = host.lastChild
  // An empty line, the one after a last line break too, has no height without an element the caret can stand before.
  if (!last || isAtom(drawn.get(last))) host.append(el(doc, "br"))
}

/** The inline nodes of an edited host: what `drawInline` drew as it was, the browser's own elements by `BROWSER_MARKS`. */
export function readInline(host: Node, drawn: Drawn): MdNode[] {
  const read = (parent: Node): MdNode[] =>
    [...parent.childNodes].flatMap((child): MdNode[] => {
      if (child.nodeType === 3) return [child.textContent ?? ""]
      if (child.nodeType !== 1) return []
      const node = drawn.get(child)
      if (isAtom(node)) return [node!]
      if (node) return [[node[0], node[1], ...read(child)]]
      const mark = BROWSER_MARKS[(child as Element).tagName]
      return mark === undefined ? read(child) : [[mark, {}, ...read(child)]]
    })
  return normalized(read(host))
}

function widthOf(node: Node, drawn: Drawn): number {
  if (node.nodeType === 3) return node.textContent!.length
  if (isAtom(drawn.get(node))) return 1
  return [...node.childNodes].reduce((width, child) => width + widthOf(child, drawn), 0)
}

function offsetOf(host: Node, container: Node, offset: number, drawn: Drawn): number {
  let at =
    container.nodeType === 3
      ? offset
      : [...container.childNodes].slice(0, offset).reduce((sum, child) => sum + widthOf(child, drawn), 0)
  for (let node = container; node !== host; node = node.parentNode!) {
    if (isAtom(drawn.get(node))) at = 0
    for (let before = node.previousSibling; before; before = before.previousSibling) at += widthOf(before, drawn)
  }
  return at
}

/** The place of `element`, which `drawInline` drew, in the text of `host`. */
export const placeOf = (host: Node, element: Node, drawn: Drawn): number =>
  offsetOf(host, element.parentNode!, [...element.parentNode!.childNodes].indexOf(element as ChildNode), drawn)

/** Where the selection starts and ends in `host`, in the widths of its nodes; `undefined` when it is not all in it. */
export function selectionIn(host: HTMLElement, drawn: Drawn): { start: number; end: number } | undefined {
  const selection = host.ownerDocument.defaultView!.getSelection()
  if (!selection?.rangeCount) return undefined
  const range = selection.getRangeAt(0)
  if (!host.contains(range.startContainer) || !host.contains(range.endContainer)) return undefined
  return {
    start: offsetOf(host, range.startContainer, range.startOffset, drawn),
    end: offsetOf(host, range.endContainer, range.endOffset, drawn),
  }
}

/** Where in the nodes of `host` the place `at` of its text is. */
export function pointAt(host: Node, at: number, drawn: Drawn): [Node, number] {
  let left = at
  const find = (parent: Node): [Node, number] | undefined => {
    for (const [index, child] of [...parent.childNodes].entries()) {
      const width = widthOf(child, drawn)
      if (child.nodeType === 3) {
        if (left <= width) return [child, left]
      } else if (isAtom(drawn.get(child))) {
        if (left === 0) return [parent, index]
      } else if (left <= width && child.hasChildNodes()) return find(child) ?? [parent, index + 1]
      left -= width
    }
    return undefined
  }
  const found = find(host)
  if (found) return found
  const last = host.lastChild
  const filler = last?.nodeName === "BR" && !drawn.has(last)
  return [host, host.childNodes.length - (filler ? 1 : 0)]
}

/** Selects from `start` to `end` in `host`, which takes the focus. */
export function selectIn(host: HTMLElement, start: number, end: number, drawn: Drawn): void {
  host.focus()
  const selection = host.ownerDocument.defaultView!.getSelection()
  if (!selection) return
  const range = host.ownerDocument.createRange()
  range.setStart(...pointAt(host, start, drawn))
  range.setEnd(...pointAt(host, end, drawn))
  selection.removeAllRanges()
  selection.addRange(range)
}
