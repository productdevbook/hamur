import type { Behavior } from '@hamur/ui-core/primitive/index'

type Fill = <P extends Record<string, unknown>>(
  primitive: { capabilities: object },
  slot: string,
  props: P,
) => P

/**
 * A behavior of the lists of rows (GridList, Tree, JSON Tree View): the slot of the list takes its
 * `keydown` after the handlers the rows' widgets have in the renderer (a delegated or React
 * handler), so a key a widget prevented is seen, as a roving group's are. A renderer capability
 * (rule 6): each renderer orders the root's keys once for every primitive that declares it.
 */
export const keysAfterRowsOn = (slot: string): Behavior => ({
  name: 'keysAfterRows',
  // Not `slots`: a renderer takes a capability's `slots` for parts it renders on its own.
  capability: { name: 'keysAfterRows', keySlots: [slot], withEventsAfterParts: fill },
})

/** `keysAfterRowsOn` the `root` slot. */
export const keysAfterRows: Behavior = /* @__PURE__ */ keysAfterRowsOn('root')

/** Whether `slot` of `primitive` takes its keys after the rows' handlers. */
export const takesKeysAfterRows = (primitive: { capabilities: object }, slot: string) => {
  const capabilities = primitive.capabilities as Record<string, { keySlots?: unknown } | undefined>
  const slots = capabilities.keysAfterRows?.keySlots
  return Array.isArray(slots) && slots.includes(slot)
}

/**
 * A behavior of slots whose own handlers of some event types (`slot: types`) run after the
 * handlers the parts inside them have in the renderer, so a part's handler that prevents one stops
 * the slot's (the Scheduler's Grid and Agenda). A renderer capability, as `keysAfterRows`: a
 * renderer whose listeners already run in the DOM's bubbling order (Vue, Angular) holds nothing.
 * With `replaces` the slot sends another event in the place of one it stops, so a renderer that
 * holds it to the window (Solid) runs it before the handlers of the ancestors instead.
 */
export const eventsAfterParts = (
  slots: Record<string, readonly string[]>,
  { replaces = false }: { replaces?: boolean } = {},
): Behavior => ({
  name: 'eventsAfterParts',
  capability: { name: 'eventsAfterParts', eventSlots: slots, replaces, withEventsAfterParts: fill },
})

const NONE: readonly string[] = []

/** The event types `slot` of `primitive` takes after the handlers of the parts inside it. */
export const eventsAfterPartsOf = (
  primitive: { capabilities: object },
  slot: string,
): readonly string[] => {
  const capabilities = primitive.capabilities as Record<
    string,
    { eventSlots?: Record<string, readonly string[]> } | undefined
  >
  return capabilities.eventsAfterParts?.eventSlots?.[slot] ?? NONE
}

/** Whether the slots of `eventsAfterParts` send another event in the place of the one they stop. */
export const replacesEvents = (primitive: { capabilities: object }) =>
  Boolean(
    (primitive.capabilities as Record<string, { replaces?: boolean } | undefined>).eventsAfterParts
      ?.replaces,
  )

const NOOP = () => {}
const HANDLER: Record<string, string> = {
  keydown: 'onKeyDown',
  pointerdown: 'onPointerDown',
  mousedown: 'onMouseDown',
  click: 'onClick',
  auxclick: 'onAuxClick',
}

/**
 * `props` with a no-op handler for each event `slot` takes after the parts inside it (its keys
 * after the rows, or `eventsAfterParts`) that has none: a renderer whose own handler holds the
 * slot's events (React's) needs one there. Reached through the capabilities (hoisted: `keysAfterRows`
 * is made at load), so a page without them does not bundle it.
 */
function fill<P extends Record<string, unknown>>(
  primitive: { capabilities: object },
  slot: string,
  props: P,
): P {
  const types = takesKeysAfterRows(primitive, slot)
    ? ['keydown', ...eventsAfterPartsOf(primitive, slot)]
    : eventsAfterPartsOf(primitive, slot)
  const missing = types.filter((type) => typeof props[HANDLER[type] ?? ''] !== 'function')
  return missing.length
    ? { ...props, ...Object.fromEntries(missing.map((type) => [HANDLER[type], NOOP])) }
    : props
}

/** `fill` when the primitive declares `keysAfterRows` or `eventsAfterParts`, else `props`. */
export const withEventsAfterParts: Fill = (primitive, slot, props) => {
  const capabilities = primitive.capabilities as Record<string, { withEventsAfterParts?: Fill }>
  const own = (capabilities.keysAfterRows ?? capabilities.eventsAfterParts)?.withEventsAfterParts
  return own ? own(primitive, slot, props) : props
}
