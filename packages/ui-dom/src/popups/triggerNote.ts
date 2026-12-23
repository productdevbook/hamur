import {
  getPopoverAnnounceControlWarning,
  getPopoverAnnounceModalWarning,
  styleToString,
} from '@hamur/ui-core'
import { createLogOnce } from '@hamur/ui-utils/createLogOnce'
import { ownerDocument, ownerWindow } from '@hamur/ui-utils/owner'
import { LiveStatus } from '../live-status'
import { tabbable } from './tabbable'
import { Frame } from './timeout'

const warnOnce = createLogOnce('warn')

/**
 * The text a popup is spoken as: its text nodes with whitespace collapsed, a space between blocks,
 * and nothing hidden from assistive technology, such as the inert copy a Viewport morphs from.
 */
export function getSpokenText(element: Element) {
  const view = ownerWindow(element)
  // The popup's own visibility: its opening style may hide it when it is read.
  const { visibility: own } = view.getComputedStyle(element)
  const read = (parent: Element, visibility: string): string =>
    Array.from(parent.childNodes, (node) => {
      if (node.nodeType === 3) {
        return visibility === 'visible' || visibility === own ? node.nodeValue : ''
      }
      if (node.nodeType !== 1) return ''
      const child = node as Element
      if (child.localName === 'br') return ' '
      if (child.matches('[inert], [aria-hidden="true"]')) return ''
      const style = view.getComputedStyle(child)
      if (style.display === 'none') return ''
      const text = read(child, style.visibility)
      const inline = style.display.startsWith('inline') || style.display === 'contents'
      return inline ? text : ` ${text} `
    }).join('')
  return read(element, own).replace(/\s+/g, ' ').trim()
}

function createRegion(trigger: Element, status: LiveStatus) {
  const region = ownerDocument(trigger).createElement('span')
  const { style, ...attributes } = status.getStatusProps()
  for (const name in attributes) region.setAttribute(name, String(attributes[name]))
  region.style.cssText = styleToString(style as Record<string, unknown>)
  return region
}

const beside = /* @__PURE__ */ new WeakSet<Node>()

/**
 * Puts `node` next to a trigger and keeps it there when a renderer, which does not know of it,
 * moves the trigger or inserts between the two. Nodes placed by this function may sit in between.
 */
export function keepBeside(trigger: Element, node: Element, side: 'before' | 'after') {
  const next = side === 'after' ? 'nextSibling' : 'previousSibling'
  let parent: Node | null = null
  const place = () => {
    let sibling = trigger[next]
    while (sibling && sibling !== node && beside.has(sibling)) sibling = sibling[next]
    if (sibling !== node) trigger[side](node)
    if (trigger.parentNode === parent) return
    observer.disconnect()
    parent = trigger.parentNode
    if (parent) observer.observe(parent, { childList: true })
  }
  const observer = new (ownerWindow(trigger).MutationObserver)(place)
  beside.add(node)
  place()
  return { place, stop: () => observer.disconnect() }
}

/** The status regions beside the triggers of an `announce` popup, and what is spoken in them. */
export function createTriggerNotes() {
  const notes = new Map<Element, { status: LiveStatus; place: () => void }>()
  const frame = new Frame()
  return {
    /** Puts an empty region after a trigger: one that arrives with its text is often not read. */
    bind(trigger: Element) {
      const status = new LiveStatus()
      const region = createRegion(trigger, status)
      const { place, stop } = keepBeside(trigger, region, 'after')
      status.setStatusElement(region)
      const note = { status, place }
      notes.set(trigger, note)
      // A renderer may bind a trigger before it is in its parent.
      queueMicrotask(() => {
        if (notes.get(trigger) === note) place()
      })
      return () => {
        if (notes.get(trigger) === note) notes.delete(trigger)
        stop()
        region.remove()
      }
    },
    /**
     * Speaks an open popup beside `trigger`, or only checks it without one; a frame later, when a
     * renderer has committed what the open changed inside it, and again when its text changes.
     * Returns the end of the open.
     */
    open(popup: HTMLElement, trigger: Element | null) {
      let last = ''
      const read = () => {
        if (process.env.NODE_ENV !== 'production' && tabbable(popup).length > 0) {
          warnOnce(getPopoverAnnounceControlWarning())
        }
        const note = trigger && notes.get(trigger)
        if (!note) return
        note.place()
        const text = getSpokenText(popup)
        if (text !== last) note.status.announce(text)
        last = text
      }
      const observer = new (ownerWindow(popup).MutationObserver)(() => frame.request(read))
      observer.observe(popup, {
        attributes: true,
        characterData: true,
        childList: true,
        subtree: true,
      })
      frame.request(read)
      return () => {
        observer.disconnect()
        frame.cancel()
        if (trigger) notes.get(trigger)?.status.clear()
      }
    },
  }
}

export function warnModalNote() {
  if (process.env.NODE_ENV !== 'production') warnOnce(getPopoverAnnounceModalWarning())
}
