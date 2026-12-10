/**
 * The renderer's public surface (`@hamur/ui-vue/primitive`, 02 · Generic renderers,
 * Extension): parts for any primitive, a built-in one extended with `withBehavior` among them,
 * and `usePart` for a part written by hand.
 */
import type { VNode } from 'vue'
import type { Primitive, SlotName, SlotStateOf } from '@hamur/ui-core/primitive/index'
import {
  createParts as createPrimitiveParts,
  injectInstance,
  pascal,
  usePart as renderPart,
} from './primitive'
import type { PartProps, Parts, Tags } from './primitive'
import { popupParts } from './primitive-popup'
import { anchoredPopupParts } from './primitive-popup-anchored'

export type { PartProps, Parts, Tags }

const OWN = ['className', 'style', 'render', 'partKey']

/**
 * The parts of `primitive`: `Root`, and one part per slot of `tags`, rendered as that tag. A
 * popup primitive (Popover, extended or not) gets the popup layer's parts.
 */
export function createParts<P extends Primitive, const T extends Tags<P>>(
  primitive: P,
  tags: T,
): Parts<P, T> {
  return (
    primitive.capabilities.popup
      ? ('positioner' in tags ? (anchoredPopupParts as typeof popupParts) : popupParts)(
          primitive,
          tags,
          pascal(primitive.name),
        )
      : createPrimitiveParts(primitive, tags)
  ) as never
}

/**
 * Called in a component's `setup`: the part of `slot` of the instance of `primitive`'s Root around
 * it, a part written by hand for a built-in slot or one a behavior added. Returns the function the
 * render function calls with the part's props (the component's attributes) and its default slot.
 */
export function usePart<P extends Primitive, K extends SlotName<P>>(
  primitive: P,
  slot: K,
  tag = 'div',
): (
  props?: PartProps<P, K>,
  children?: (slot: { state: SlotStateOf<P, K> }) => VNode[],
) => VNode | null {
  const instance = injectInstance(primitive)
  if (!instance) {
    const name = pascal(primitive.name)
    throw new Error(
      `Base UI: ${name}RootContext is missing. ${name} parts must be placed within <${name}.Root>.`,
    )
  }
  const own = new Set([...OWN, ...Object.keys(primitive.slots[slot].props)])
  const part = renderPart(instance, slot, tag)
  return (props = {} as PartProps<P, K>, children) => {
    const given: Record<string, unknown> = {}
    const attrs: Record<string, unknown> = {}
    for (const [name, value] of Object.entries(props)) {
      ;(own.has(name) ? given : attrs)[name] = value
    }
    return part(given, attrs, children)
  }
}
