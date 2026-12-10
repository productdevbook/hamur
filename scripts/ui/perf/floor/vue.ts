/**
 * The floor (02 · Generic renderers, BN-434): a Separator-shaped test primitive, one slot with
 * `role` and `aria-orientation`, through Vue's generic renderer.
 */
import { createBareParts } from '../../../../packages/ui-vue/src/primitive'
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

export const Separator = createBareParts(separator, { root: 'div' }).Root
