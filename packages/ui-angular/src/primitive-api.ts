/**
 * The renderer's public surface (`@hamur/ui-angular/primitive`, 02 · Generic renderers,
 * Extension): the root's providers and the part of a directive written by hand, for any primitive,
 * a built-in one extended with `withBehavior` among them.
 */
import type { Provider } from '@angular/core'
import type { Primitive, SlotName } from '@hamur/ui-core/primitive/index'
import { injectPart as bindPart, providePrimitive as provideRoot } from './internals/primitive'
import type { PartRef } from './internals/primitive'
import { injectPopupPart, providePopupRoot } from './internals/primitive-popup'
import { anchoredKit } from './internals/primitive-popup-anchored'

export type { PartRef }

/**
 * The providers of a root directive of `primitive` (the popup layer's too, for a popup
 * primitive). The parts below it, the base component's among them, read its instance.
 */
export function providePrimitive(primitive: Primitive): Provider[] {
  return [
    provideRoot(primitive),
    ...(primitive.capabilities.popup ? providePopupRoot(primitive) : []),
  ]
}

/**
 * The part of a directive, called in a field initializer with the directive (`this`): the root
 * with `slot` `null`, its options read from the directive's inputs of their names, else the part
 * of that slot. The directive writes the slot's attributes in its `host` bindings, each
 * `part.attr('<name>')`.
 */
export function injectPart<P extends Primitive>(
  primitive: P,
  slot: SlotName<P> | null,
  owner: object,
): PartRef {
  return primitive.capabilities.popup
    ? injectPopupPart(
        primitive,
        slot,
        owner,
        undefined,
        'positioner' in primitive.slots ? anchoredKit : undefined,
      )
    : bindPart(primitive, slot, owner)
}
