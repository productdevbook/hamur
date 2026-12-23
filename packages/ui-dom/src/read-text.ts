import { ownerWindow } from '@hamur/ui-utils/owner'

const UNREAD_TAGS = new Set(['SCRIPT', 'STYLE', 'TEMPLATE', 'NOSCRIPT'])

/**
 * The text of `nodes` as it is read out: what is rendered, with the `alt` of its images, a space
 * between blocks, and without what assistive technology does not get or `isSkipped` leaves out.
 */
export function readText(
  nodes: Iterable<Node>,
  isSkipped: (element: Element, style: CSSStyleDeclaration) => boolean,
): string {
  let text = ''
  const walk = (node: Node) => {
    if (node.nodeType === 3) {
      text += (node as Text).data
      return
    }
    if (node.nodeType !== 1) return
    const element = node as HTMLElement
    if (
      UNREAD_TAGS.has(element.tagName) ||
      element.hidden ||
      element.getAttribute('aria-hidden') === 'true'
    ) {
      return
    }
    const style = ownerWindow(element).getComputedStyle(element)
    const { display } = style
    if (display === 'none' || isSkipped(element, style)) return
    if (element.tagName === 'IMG' || element.tagName === 'BR') {
      text += ` ${element.getAttribute('alt') ?? ''} `
      return
    }
    const inline = display === 'inline' || display === 'contents' || display === ''
    if (!inline) text += ' '
    element.childNodes.forEach(walk)
    if (!inline) text += ' '
  }
  for (const node of nodes) walk(node)
  return text.replace(/\s+/g, ' ').trim()
}
