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
 * and nothing hidden from assistive technology.
 */
export function getSpokenText(element: Element) {
  const view = ownerWindow(element)
  const read = (parent: Element): string =>
    Array.from(parent.childNodes, (node) => {
      if (node.nodeType === 3) return node.nodeValue ?? ''
      if (node.nodeType !== 1) return ''
      const child = node as Element
      if (child.localName === 'br') return ' '
      const { display } = view.getComputedStyle(child)
      if (display === 'none' || child.getAttribute('aria-hidden') === 'true') return ''
      const inline = display.startsWith('inline') || display === 'contents'
      return inline ? read(child) : ` ${read(child)} `
    }).join('')
  return read(element).replace(/\s+/g, ' ').trim()
}

function createRegion(trigger: Element, status: LiveStatus) {
  const region = ownerDocument(trigger).createElement('span')
  const { style, ...attributes } = status.getStatusProps()
  for (const name in attributes) region.setAttribute(name, String(attributes[name]))
  region.style.cssText = styleToString(style as Record<string, unknown>)
  return region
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
      const place = () => {
        if (!region.parentNode) trigger.after(region)
      }
      status.setStatusElement(region)
      const note = { status, place }
      notes.set(trigger, note)
      place()
      // A renderer may bind a trigger before it is in its parent.
      queueMicrotask(() => {
        if (notes.get(trigger) === note) place()
      })
      return () => {
        if (notes.get(trigger) === note) notes.delete(trigger)
        region.remove()
      }
    },
    /**
     * Speaks an open popup beside `trigger`, or only checks it without one; a frame later, when a
     * renderer has committed what the open changed inside it. Returns the end of the open.
     */
    open(popup: HTMLElement, trigger: Element | null) {
      frame.request(() => {
        if (process.env.NODE_ENV !== 'production' && tabbable(popup).length > 0) {
          warnOnce(getPopoverAnnounceControlWarning())
        }
        const note = trigger && notes.get(trigger)
        if (!note) return
        note.place()
        note.status.announce(getSpokenText(popup))
      })
      return () => {
        frame.cancel()
        if (trigger) notes.get(trigger)?.status.clear()
      }
    },
  }
}

export function warnModalNote() {
  if (process.env.NODE_ENV !== 'production') warnOnce(getPopoverAnnounceModalWarning())
}
