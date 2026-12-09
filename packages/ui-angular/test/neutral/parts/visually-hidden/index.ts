import { VisuallyHidden as VisuallyHiddenDirective } from '../../../../src/visually-hidden'
import type { PartDef } from '../../renderer'

export { visuallyHiddenCssText, visuallyHiddenStyle } from '../../../../src/visually-hidden'

export const VisuallyHidden = {
  kind: 'part',
  directive: VisuallyHiddenDirective,
  tag: 'span',
  outputs: {},
} satisfies PartDef
