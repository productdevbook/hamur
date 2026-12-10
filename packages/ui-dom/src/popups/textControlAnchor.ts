import { ownerDocument, ownerWindow } from '@hamur/ui-utils/owner'

/** A text control whose characters an anchor can be measured at. */
export type TextControlElement = HTMLTextAreaElement | HTMLInputElement

/** An anchor the positioner reads in place of an element (Floating UI's virtual element). */
export interface TextControlAnchor {
  getBoundingClientRect(): DOMRectReadOnly
  contextElement: Element
}

const MIRROR_PROPERTIES = [
  'direction',
  'boxSizing',
  'width',
  'height',
  'overflowX',
  'overflowY',
  'borderTopWidth',
  'borderRightWidth',
  'borderBottomWidth',
  'borderLeftWidth',
  'borderStyle',
  'paddingTop',
  'paddingRight',
  'paddingBottom',
  'paddingLeft',
  'fontStyle',
  'fontVariant',
  'fontWeight',
  'fontStretch',
  'fontSize',
  'fontSizeAdjust',
  'lineHeight',
  'fontFamily',
  'textAlign',
  'textTransform',
  'textIndent',
  'textDecoration',
  'letterSpacing',
  'wordSpacing',
  'tabSize',
  'MozTabSize',
] as const

const mirrors = new WeakMap<Node, HTMLDivElement>()

function getMirror(element: TextControlElement) {
  const root = element.getRootNode()
  let mirror = mirrors.get(root)
  if (!mirror) {
    mirror = ownerDocument(element).createElement('div')
    mirror.setAttribute('aria-hidden', 'true')
    mirrors.set(root, mirror)
  }
  return {
    mirror,
    container: root.nodeType === 11 ? (root as ShadowRoot) : ownerDocument(element).body,
  }
}

/**
 * The rectangle of the text from `start` to `end` in a `textarea` or `input`, relative to the
 * element's border box with its scroll at the origin, measured in a hidden mirror styled as the
 * element (one per document or shadow root).
 */
export function measureTextControlRange(element: TextControlElement, start: number, end: number) {
  const style = ownerWindow(element).getComputedStyle(element)
  const { mirror, container } = getMirror(element)
  const mirrorStyle = mirror.style as unknown as Record<string, string>
  const computed = style as unknown as Record<string, string>
  for (const property of MIRROR_PROPERTIES) {
    if (computed[property] !== undefined) {
      mirrorStyle[property] = computed[property]
    }
  }
  const multiline = element.tagName === 'TEXTAREA'
  mirrorStyle.position = 'absolute'
  mirrorStyle.top = '0'
  mirrorStyle.left = '0'
  mirrorStyle.visibility = 'hidden'
  mirrorStyle.pointerEvents = 'none'
  mirrorStyle.overflow = 'hidden'
  mirrorStyle.whiteSpace = multiline ? 'pre-wrap' : 'pre'
  mirrorStyle.overflowWrap = multiline ? 'break-word' : 'normal'
  const doc = ownerDocument(element)
  mirror.textContent = element.value.slice(0, start)
  const span = doc.createElement('span')
  span.textContent = element.value.slice(start, end) || '​'
  mirror.append(span)
  container.append(mirror)
  const mirrorRect = mirror.getBoundingClientRect()
  const spanRect = span.getBoundingClientRect()
  mirror.remove()
  mirror.textContent = ''
  return {
    left: spanRect.left - mirrorRect.left,
    top: spanRect.top - mirrorRect.top,
    width: spanRect.width,
    height: spanRect.height,
  }
}

/**
 * A virtual anchor at the character at `start`: its rectangle follows the element and
 * its scroll, clamped to the element's box when the character is scrolled out of it.
 */
export function createTextControlAnchor(
  element: TextControlElement,
  start: number,
): TextControlAnchor {
  const end = start + (Array.from(element.value.slice(start, start + 2))[0]?.length ?? 1)
  const offset = measureTextControlRange(element, start, end)
  return {
    contextElement: element,
    getBoundingClientRect() {
      const box = element.getBoundingClientRect()
      const left = box.left + offset.left - element.scrollLeft
      let top = box.top + offset.top - element.scrollTop
      if (top < box.top) {
        top = box.top
      } else if (top + offset.height > box.bottom) {
        top = Math.max(box.top, box.bottom - offset.height)
      }
      return {
        x: left,
        y: top,
        left,
        top,
        right: left + offset.width,
        bottom: top + offset.height,
        width: offset.width,
        height: offset.height,
        toJSON() {
          return this
        },
      } as DOMRectReadOnly
    },
  }
}
