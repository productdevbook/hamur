import { computed, h } from 'vue'
import type { FocusTrapInteractionType } from '@hamur/ui-core'
import { focusTrapPrimitive, focusTrapTags } from '@hamur/ui-dom/focus-trap'
import { createBareParts } from '../primitive'
import type { RootCapability } from '../primitive'
import { resolveElementTarget } from '../useRender'

export type {
  FocusTrapChangeEventDetails,
  FocusTrapChangeReason,
  FocusTrapInteractionType,
  FocusTrapState,
} from '@hamur/ui-core'

/** An element, a Vue `ref`, a `{ current }` object or a component instance. */
export type FocusTrapInsideItem = unknown

export type FocusTrapFocusOption =
  | boolean
  | unknown
  | ((interactionType: FocusTrapInteractionType) => boolean | HTMLElement | null | void)

type Option = (...args: unknown[]) => unknown

const isPlain = (value: unknown) =>
  value == null || typeof value === 'boolean' || value instanceof Element

const toFocusOption = (value: unknown): unknown =>
  typeof value === 'function'
    ? (...args: unknown[]) => {
        const result = (value as Option)(...args)
        return isPlain(result) ? result : resolveElementTarget(result)
      }
    : isPlain(value)
      ? value
      : () => resolveElementTarget(value)

const resolve = (items: unknown[]) => items.map((item) => resolveElementTarget<Element>(item))

const toInside = (value: unknown) => {
  if (value == null) return undefined
  return typeof value === 'function'
    ? () => resolve((value as () => unknown[])())
    : () => resolve(value as unknown[])
}

/**
 * Its options take Vue refs and component instances where the primitive takes elements, and the
 * guards are the Root's first and last children.
 */
const root: RootCapability = {
  props: {},
  late: true,
  before(props) {
    const inside = computed(() => toInside(props.inside))
    const initialFocus = computed(() => toFocusOption(props.initialFocus))
    const finalFocus = computed(() => toFocusOption(props.finalFocus))
    return () => ({
      inside: inside.value,
      initialFocus: initialFocus.value,
      finalFocus: finalFocus.value,
    })
  },
  setup: () => ({
    attrs: (attrs) => attrs,
    after: () => [],
    wrap: (children) => (slot) => [
      h(parts.BeforeGuard),
      ...(children?.(slot) ?? []),
      h(parts.AfterGuard),
    ],
  }),
}

const parts = createBareParts(focusTrapPrimitive, focusTrapTags, root)

/**
 * Keeps keyboard focus inside its region while active: Tab and Shift+Tab wrap at the edges, Escape
 * asks to deactivate, and under `modal` the rest of the page is `inert`. Focus returns where it was
 * on deactivation. Renders a `<div>` element.
 */
export const FocusTrap = parts.Root
