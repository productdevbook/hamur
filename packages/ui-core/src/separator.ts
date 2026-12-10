import { defineOptions, definePrimitive, opt } from './primitive'
import type { Props } from './props'
import type { PartTree } from './primitive'

export type SeparatorOrientation = 'horizontal' | 'vertical'

export interface SeparatorState {
  orientation: SeparatorOrientation
}

/** The props of a separator element: its role and orientation. */
export function getSeparatorProps(orientation: SeparatorOrientation = 'horizontal'): Props {
  return { role: 'separator', 'aria-orientation': orientation }
}

// Toolbar, Splitter and the other adapters reach `getSeparatorProps` through the core barrel; the
// annotations keep the kernel out of their bundles.
const separatorOptions = /* @__PURE__ */ defineOptions({
  orientation: /* @__PURE__ */ opt.enum(['horizontal', 'vertical'], {
    default: 'horizontal',
    doc: 'The orientation of the separator.',
  }),
})

/** Separator as a primitive (01 · The primitive): one part, its role and its orientation. */
export const separatorPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'separator',
  options: separatorOptions,
  slots: (slot) => ({
    root: slot({
      attrs: {
        role: 'separator',
        'aria-orientation': (_, options) => options.orientation,
        'data-orientation': (_, options) => options.orientation,
      },
      state: (_, options): SeparatorState => ({ orientation: options.orientation }),
    }),
  }),
})

/** The element each part renders as (`scripts/ui/gen-parts.ts`). */
export const separatorTags = { root: 'div' } as const

/** The text of the docs data (`scripts/ui/docs/primitive.ts`): what the descriptors cannot hold. */
export const separatorDocs = {
  component: 'Separator',
  source: 'packages/ui-core/src/separator.ts',
  parts: {
    Separator: {
      slot: 'root',
      export: 'Separator',
      description: 'A separator element accessible to screen readers.\nRenders a `<div>` element.',
      options: true,
      attributes: {
        'data-orientation': 'Indicates the orientation of the separator.',
      },
      props: {
        orientation: {
          type: 'Orientation',
        },
      },
    },
  },
}

export const separatorTree: PartTree = {
  component: 'Separator',
  root: { part: 'Separator', options: true },
}
