import { definePrimitive } from './primitive'
import { styleToString } from './props'
import type { Props } from './props'
import type { PartTree } from './primitive'

export interface VisuallyHiddenState {}

/** Hides content from sight and layout and keeps it in the accessibility tree. */
export const visuallyHiddenStyle = Object.freeze({
  clipPath: 'inset(50%)',
  overflow: 'hidden',
  whiteSpace: 'nowrap',
  border: 0,
  padding: 0,
  width: '1px',
  height: '1px',
  margin: '-1px',
  position: 'absolute',
} as const)

/** `visuallyHiddenStyle` as declarations, for a `style` attribute string or a stylesheet class. */
export const visuallyHiddenCssText = styleToString(visuallyHiddenStyle)

/** The props of a visually hidden element: its style. */
export function getVisuallyHiddenProps(): Props {
  return { style: visuallyHiddenStyle }
}

const noState = (): VisuallyHiddenState => ({})

/** VisuallyHidden as a primitive (01 · The primitive): one part, hidden by its style. */
export const visuallyHiddenPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'visually-hidden',
  slots: (slot) => ({
    root: slot({ attrs: { style: visuallyHiddenCssText }, state: noState }),
  }),
})

/** The element each part renders as (`scripts/ui/gen-parts.ts`). */
export const visuallyHiddenTags = { root: 'span' } as const

/** The text of the docs data (`scripts/ui/docs/primitive.ts`): what the descriptors cannot hold. */
export const visuallyHiddenDocs = {
  component: 'VisuallyHidden',
  source: 'packages/ui-core/src/visually-hidden.ts',
  parts: {
    VisuallyHidden: {
      slot: 'root',
      export: 'VisuallyHidden',
      description:
        'Content that is not painted and takes no room in the layout, and stays in the accessibility tree.\nRenders a `<span>` element.',
      options: true,
      attributes: {},
    },
  },
  others: [
    {
      name: 'visuallyHiddenCssText',
      description:
        '`visuallyHiddenStyle` as declarations, for a `style` attribute string or a stylesheet class.',
    },
    {
      name: 'visuallyHiddenStyle',
      description: 'Hides content from sight and layout and keeps it in the accessibility tree.',
    },
  ],
}

export const visuallyHiddenTree: PartTree = {
  component: 'VisuallyHidden',
  root: { part: 'VisuallyHidden', options: true, children: ['Hidden'] },
}
