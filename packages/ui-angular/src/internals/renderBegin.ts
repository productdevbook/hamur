import { ChangeDetectorRef, DestroyRef, ElementRef, inject, untracked } from '@angular/core'
import { makeEventPreventable } from '@hamur/ui-core'
import type { SlotRecord } from '@hamur/ui-core/primitive/index'
import { slotEventTypes } from '@hamur/ui-dom/primitive/index'

const BEGIN = ['click', 'keydown', 'pointerdown', 'mousedown', 'input']

type Handler = (event: Event) => void
type Renderer = { begin?: Handler }

interface Muxed {
  readonly handlers: Handler[]
  readonly listener: Handler
}

const muxes = new WeakMap<Element, Map<string, Muxed>>()
const rooted = new WeakMap<Element, object>()

/**
 * One capturing listener per event type on the element, whatever the number of handlers that ask
 * for it (the part's begin and marker, the disabled guard). They run in the order they were added;
 * one that stops the event's propagation (the guard) ends the run. At the target, capturing
 * listeners run before the others, so the author's listeners come after.
 */
export function captureOn(element: Element, type: string, handler: Handler) {
  let types = muxes.get(element)
  if (!types) muxes.set(element, (types = new Map()))
  let muxed = types.get(type)
  if (!muxed) {
    const handlers: Handler[] = []
    muxed = {
      handlers,
      listener(event) {
        for (const run of handlers.slice()) {
          run(event)
          if (event.cancelBubble) break
        }
      },
    }
    types.set(type, muxed)
    element.addEventListener(type, muxed.listener, true)
  }
  muxed.handlers.push(handler)
  return () => {
    const current = types.get(type)!
    current.handlers.splice(current.handlers.indexOf(handler), 1)
    if (!current.handlers.length) {
      types.delete(type)
      element.removeEventListener(type, current.listener, true)
      if (!types.size) muxes.delete(element)
    }
  }
}

const ownTypes = new WeakMap<SlotRecord, [Set<string>, string[]]>()
const ownTypesWithField = new WeakMap<SlotRecord, [Set<string>, string[]]>()

function typesOf(slot: SlotRecord, field: boolean) {
  const cache = field ? ownTypesWithField : ownTypes
  let types = cache.get(slot)
  if (!types) {
    const own = new Set([
      ...slotEventTypes(slot),
      ...(slot.press.length ? ['mousedown'] : []),
      ...(field ? ['focus', 'blur'] : []),
    ])
    cache.set(slot, (types = [own, [...new Set([...BEGIN, ...own])]]))
  }
  return types
}

/**
 * The events a part handles are made preventable before the author's listeners, and an event on a
 * part starts its root's render pass when the root's renderer names one (`begin`: the runtime's
 * effects wait for the pass the handler's change renders). An event the part handles also marks
 * its view for check, as the host listener it replaces did, so a zoneless app renders. A part that handles nothing inside
 * another part of the same root leaves both to that part, whose capturing listeners see its events.
 */
export function injectRenderBegin(
  root: { options?: (() => { renderer?: unknown } | undefined) | undefined },
  slot: SlotRecord,
  field: boolean,
) {
  const host = inject<ElementRef<Node>>(ElementRef).nativeElement
  const view = inject(ChangeDetectorRef)
  if (!(host instanceof Element)) return
  const [own, types] = typesOf(slot, field)
  for (let node = host.parentElement; !own.size && node; node = node.parentElement) {
    if (rooted.get(node) === root) return
  }
  rooted.set(host, root)
  const handler = (event: Event) => {
    if (own.has(event.type)) {
      makeEventPreventable(event)
      view.markForCheck()
    }
    if (BEGIN.includes(event.type)) {
      const renderer = untracked(() => root.options?.())?.renderer as Renderer | undefined
      renderer?.begin?.(event)
    }
  }
  const stops = types.map((type) => captureOn(host, type, handler))
  inject(DestroyRef).onDestroy(() => {
    rooted.delete(host)
    for (const stop of stops) stop()
  })
}
