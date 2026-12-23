import { ownerDocument, ownerWindow } from '@hamur/ui-utils/owner'
import { TEXT_STYLE_PROPERTIES, copyStyle } from '../text-style'

/** A text control whose characters an anchor can be measured at. */
export type TextControlElement = HTMLTextAreaElement | HTMLInputElement

/** An anchor the positioner reads in place of an element (Floating UI's virtual element). */
export interface TextControlAnchor {
  getBoundingClientRect(): DOMRectReadOnly
  contextElement: Element
}

const MIRROR_PROPERTIES = [
  ...TEXT_STYLE_PROPERTIES,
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
  'textAlign',
  'textDecoration',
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

const px = (value: string) => Number.parseFloat(value) || 0

// The computed `width` of a content box still holds its scrollbar, on the left in some right-to-left fields.
export function getTextControlBox(
  element: TextControlElement,
  style = ownerWindow(element).getComputedStyle(element),
) {
  const borderLeft = px(style.borderLeftWidth)
  const borders = borderLeft + px(style.borderRightWidth)
  const paddings = px(style.paddingLeft) + px(style.paddingRight)
  const content = px(style.width) - (style.boxSizing === 'border-box' ? borders + paddings : 0)
  // The sizes in whole pixels can be off by one from the computed ones, and Firefox leaves the padding
  // of an input, which has no scrollbar, out of its client width.
  const taken =
    element.tagName === 'INPUT' ? 0 : element.offsetWidth - element.clientWidth - borders
  const holds = content - (element.clientWidth - paddings) > 1
  const scrollbar = taken > 1 && holds ? Math.round(taken) : 0
  const scrollbarStart = taken > 1 ? Math.max(0, Math.round(element.clientLeft - borderLeft)) : 0
  return {
    scrollbar,
    scrollbarStart,
    left: borderLeft + scrollbarStart + px(style.paddingLeft),
    top: px(style.borderTopWidth) + px(style.paddingTop),
    width: content - scrollbar,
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
  copyStyle(style, mirror, MIRROR_PROPERTIES)
  const mirrorStyle = mirror.style
  const multiline = element.tagName === 'TEXTAREA'
  const { scrollbar, scrollbarStart } = getTextControlBox(element, style)
  if (scrollbar > 0) mirrorStyle.width = `${px(style.width) - scrollbar}px`
  mirrorStyle.position = 'absolute'
  mirrorStyle.top = '0'
  mirrorStyle.left = '0'
  mirrorStyle.visibility = 'hidden'
  mirrorStyle.pointerEvents = 'none'
  mirrorStyle.overflow = 'hidden'
  if (!multiline || !style.whiteSpace) mirrorStyle.whiteSpace = multiline ? 'pre-wrap' : 'pre'
  if (!multiline || !style.overflowWrap) {
    mirrorStyle.overflowWrap = multiline ? 'break-word' : 'normal'
  }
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
    left: spanRect.left - mirrorRect.left + scrollbarStart,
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
