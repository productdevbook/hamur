import { HeaderRoot, HeaderRow } from '../../../../src/header'
import type { PartDef } from '../../renderer'

export const Header = {
  Root: {
    kind: 'part',
    directive: HeaderRoot,
    tag: 'header',
    outputs: { onStuckChange: ['stuckChange', (event) => [event.value, event.details]] },
  },
  Row: {
    kind: 'part',
    directive: HeaderRow,
    tag: 'div',
    outputs: {
      onHiddenChange: ['hiddenChange', (event) => [event.value, event.details]],
      onCompactChange: ['compactChange', (event) => [event.value, event.details]],
    },
  },
} satisfies Record<string, PartDef>
