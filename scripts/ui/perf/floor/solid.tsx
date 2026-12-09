/**
 * The floor (02 · Generic renderers, BN-434): a Separator-shaped test primitive, one slot with
 * `role` and `aria-orientation`, through Solid's generic renderer.
 */
import { createParts } from '../../../../packages/ui-solid/src/internals/primitive'
import { defineOptions, definePrimitive, opt } from '../../../../packages/ui-core/src/primitive/index'

const separator = definePrimitive({
  name: 'separator',
  options: defineOptions({
    orientation: opt.enum(['horizontal', 'vertical'], { default: 'horizontal' }),
  }),
  slots: (slot) => ({
    root: slot({
      attrs: {
        role: 'separator',
        'aria-orientation': (_, options) => options.orientation,
      },
    }),
  }),
})

export const Separator = createParts(separator, { root: 'div' }).Root
