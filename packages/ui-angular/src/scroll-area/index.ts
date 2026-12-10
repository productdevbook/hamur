import type { Coords, HiddenState, OverflowEdges, ScrollAreaRootState, Size } from '@hamur/ui-core'
import {
  ScrollArea,
  ScrollAreaContent,
  ScrollAreaCorner,
  ScrollAreaRoot,
  ScrollAreaScrollbar,
  ScrollAreaThumb,
  ScrollAreaViewport,
} from './parts'

export {
  ScrollAreaRoot,
  ScrollAreaViewport,
  ScrollAreaContent,
  ScrollAreaScrollbar,
  ScrollAreaThumb,
  ScrollAreaCorner,
}
export type { Coords, HiddenState, OverflowEdges, ScrollAreaRootState, Size }
export type {
  ScrollAreaContentState,
  ScrollAreaCornerState,
  ScrollAreaScrollbarState,
  ScrollAreaThumbState,
  ScrollAreaViewportState,
} from './parts'
export { injectScrollAreaRootContext } from './context'
export type { ScrollAreaRootContextValue } from './context'

export type ScrollAreaOverflowEdgeThreshold =
  | number
  | Partial<{ xStart: number; xEnd: number; yStart: number; yEnd: number }>

/** Every ScrollArea part, for a component's `imports`. */
export { ScrollArea }
