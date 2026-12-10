/**
 * The server entry (02 · Web Components, Server): the attributes a part writes, for a server
 * template. An element upgraded over markup that holds them writes none of them again.
 */
import { createInstance } from '@hamur/ui-core/primitive/index'
import type {
  OptionsOf,
  Primitive,
  PrimitiveOptions,
  SlotName,
  SlotPropsOf,
} from '@hamur/ui-core/primitive/index'

const escape = (value: string) =>
  value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

/**
 * The attributes of a part as a string for any template: the slot's attributes for the root's
 * `options` and the part's `props`, or `hidden` for a part that is absent. `live` attributes and
 * references to another part's generated id are written by the element when it upgrades.
 */
export function renderAttributes<P extends Primitive, K extends SlotName<P>>(
  primitive: P,
  slot: K,
  options?: OptionsOf<PrimitiveOptions<P>>,
  props?: Partial<SlotPropsOf<P, K>>,
): string {
  const instance = createInstance(primitive, { host: { env: 'server' }, options })
  const { attrs, present } = instance.part(slot, props).evaluate(props)
  instance.destroy()
  return Object.entries(present ? attrs : { hidden: '' })
    .filter((entry): entry is [string, string] => entry[1] !== undefined)
    .map(([name, value]) => (value === '' ? name : `${name}="${escape(value)}"`))
    .join(' ')
}
