import { virtualizerPrimitive as primitive } from '@hamur/ui-dom/virtualizer'

/** Vue gives the actions on the component ref (`expose`): `actionsRef` is not one of its props. */
export const virtualizerPrimitive: typeof primitive = {
  ...primitive,
  options: {
    ...primitive.options,
    actionsRef: { ...primitive.options.actionsRef, internal: true },
  },
}
