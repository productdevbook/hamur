import { Button as ButtonDirective } from '../../../../src/button'
import type { PartDef } from '../../renderer'

// The attribute names are upstream's own file; the directive writes them from the state.
export * as ButtonDataAttributes from '../../../../../../tests/ui-upstream/react/src/button/ButtonDataAttributes'

export const Button = {
  kind: 'part',
  directive: ButtonDirective,
  tag: 'button',
  outputs: {},
} satisfies PartDef
