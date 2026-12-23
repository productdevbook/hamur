import type { Props } from '@hamur/ui-core'
import type { Unbind } from '@hamur/ui-dom/primitive/index'
import {
  eventsAfterPartsOf,
  replacesEvents,
  takesKeysAfterRows,
} from '@hamur/ui-dom/keys-after-rows'

type Prevented = Event & { baseUIHandlerPrevented?: boolean }

const deferred = new WeakSet<Event>()
const contentListens = (event: Event) => {
  const popup = event.currentTarget as Node | null
  for (let node = event.target as Node | null; node && node !== popup; node = node.parentNode) {
    // oxlint-disable-next-line no-underscore-dangle
    if ((node as unknown as Record<string, unknown>)[`_$$${event.type}`]) return true
  }
  return false
}

const HANDLER_OF: Record<string, string> = {
  keydown: 'onKeyDown',
  pointerdown: 'onPointerDown',
  mousedown: 'onMouseDown',
  click: 'onClick',
  auxclick: 'onAuxClick',
}

/**
 * A popup's key handling (and a root slot's that declares `keysAfterRows`) waits
 * for the delegated handlers of its content, which may stop the key. It runs on the window, after every document listener: their order there
 * is the order they were added. Delegated handlers run at the document, after the native listeners
 * of every ancestor (a toolbar around the trigger, a list around its items), so waiting is
 * needed only when the content has one. A slot that declares `eventsAfterParts` (a Listbox's
 * root, a Scheduler's Grid and Agenda) holds those events the same way, so a handler of a part inside that prevents
 * one stops the slot's; when it `replaces` them it runs in the part's own delegated handler, before
 * the ancestors'.
 */
export function keydownDeferral(
  primitive: { name: string; capabilities: object },
  record: { name: string; press: readonly unknown[]; on: object },
) {
  // The events this binding holds back: another binding of the popup (its list) holds its own.
  const mine = new WeakSet<Event>()
  const release = (event: Event) => {
    if (mine.has(event)) (event as Prevented).baseUIHandlerPrevented = false
  }
  const keys =
    ('popup' in primitive.capabilities && !record.press.length && 'keydown' in record.on) ||
    (takesKeysAfterRows(primitive, record.name) && 'keydown' in record.on)
  const held = eventsAfterPartsOf(primitive, record.name)
  const types = held.length ? held : keys ? ['keydown'] : []
  const replaces = replacesEvents(primitive)
  let bound: Unbind | undefined
  const run = (event: Event) => {
    if (mine.delete(event)) {
      deferred.delete(event)
      bound?.dispatch(event)
    }
  }
  const reached: Props = {}
  for (const type of types) {
    reached[HANDLER_OF[type]] = (event: Prevented) => {
      if (replaces) run(event)
      else if (deferred.has(event)) event.baseUIHandlerPrevented = true
    }
  }
  return {
    enabled: types.length > 0,
    reached,
    /** The binding's handler: it holds the event back when the content has a handler to run. */
    wrap: (call: (event: Event) => void, type: string) =>
      types.includes(type)
        ? (event: Prevented) => {
            call(event)
            if (!event.baseUIHandlerPrevented && contentListens(event)) {
              mine.add(event)
              deferred.add(event)
              event.baseUIHandlerPrevented = true
            }
          }
        : call,
    /** Runs the held events on the window, and lifts the mark where the event reaches the part. */
    attach(target: Element, unbound: Unbind) {
      const view = target.ownerDocument.defaultView ?? target.ownerDocument
      bound = unbound
      for (const type of types) {
        view.addEventListener(type, run)
        target.addEventListener(type, release)
      }
      return () => {
        for (const type of types) {
          view.removeEventListener(type, run)
          target.removeEventListener(type, release)
        }
      }
    },
  }
}
