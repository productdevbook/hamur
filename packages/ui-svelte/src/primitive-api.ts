/**
 * The renderer's public surface (`@hamur/ui-svelte/primitive`, 02 · Generic renderers,
 * Extension): `usePart` for a root or a part written by hand, of any primitive (a built-in one
 * extended with `withBehavior` among them), and `Part.svelte`, which renders a part.
 */
import type { Instance, Primitive, SlotName } from '@hamur/ui-core/primitive/index'
import {
  familyOf,
  provideInstance,
  usePart as renderPart,
  usePrimitive,
} from './internals/primitive.svelte'
import type { PartModel, PartOptions, PartPropsOf, RootProps } from './internals/primitive.svelte'
import { useDirection } from './internals/direction.svelte'
import { usePopupRoot } from './internals/primitive-popup.svelte'

export { default as Part } from './internals/Part.svelte'
export type { PartModel, PartPropsOf, RootProps }

type Props = Record<string, unknown>

/**
 * Called in a component's script. With `slot` `null`, the root: makes the instance of `primitive`
 * from `props` (the root's options, read again on change) and shares it with the parts below,
 * the base component's among them; `id` is the component's `$props.id()`. With a slot, the part
 * of that slot of the root around it, which `<Part {part} tag="..." />` renders: `props` are the
 * part's own and its attributes.
 */
export function usePart<P extends Primitive>(
  primitive: P,
  slot: null,
  props: () => RootProps<P>,
  id: string,
): Instance<P>
export function usePart<P extends Primitive, K extends SlotName<P>>(
  primitive: P,
  slot: K,
  props: () => PartPropsOf<P, K>,
  options?: Pick<PartOptions, 'ref'>,
): PartModel
export function usePart(
  primitive: Primitive,
  slot: string | null,
  props: () => Props,
  more?: string | Pick<PartOptions, 'ref'>,
): Instance<Primitive> | PartModel {
  if (slot === null) {
    if (primitive.capabilities.popup) {
      const direction = 'positioner' in primitive.slots ? useDirection : undefined
      return usePopupRoot(primitive, props, more as string, direction).instance
    }
    const instance = usePrimitive(primitive, props as never, more as string)
    provideInstance(instance)
    return instance
  }
  const own = Object.keys(primitive.slots[slot].props)
  const pick = (keep: boolean) => () => {
    const out: Props = {}
    for (const [name, value] of Object.entries(props())) {
      if (own.includes(name) === keep) out[name] = value
    }
    return out
  }
  return renderPart(familyOf(primitive), slot, pick(true), pick(false), more as PartOptions)
}
