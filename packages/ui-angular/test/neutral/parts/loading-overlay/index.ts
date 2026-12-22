import {
  LoadingOverlayContent,
  LoadingOverlayOverlay,
  LoadingOverlayRoot,
} from '../../../../src/loading-overlay'
import type { PartDef } from '../../renderer'

export const LoadingOverlay = {
  Root: {
    kind: 'part',
    directive: LoadingOverlayRoot,
    tag: 'div',
    outputs: { onBlockedChange: ['blockedChange', (event) => [event.value, event.details]] },
  } satisfies PartDef,
  Content: {
    kind: 'part',
    directive: LoadingOverlayContent,
    tag: 'div',
    outputs: {},
  } satisfies PartDef,
  Overlay: {
    kind: 'part',
    directive: LoadingOverlayOverlay,
    tag: 'div',
    outputs: {},
  } satisfies PartDef,
}
