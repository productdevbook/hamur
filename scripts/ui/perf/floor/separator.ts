/**
 * The floor's primitive (02 · Generic renderers, BN-434): Separator-shaped, one slot with `role`
 * and `aria-orientation`. Every framework's floor entry renders it through its renderer; the
 * generator (`scripts/ui/gen-parts.ts`, target `floor`) writes the parts of those that generate them.
 */
import { defineOptions, definePrimitive, opt } from '../../../../packages/ui-core/src/primitive/index'

export const primitive = definePrimitive({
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

export const tags = { root: 'div' }
