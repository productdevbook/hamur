import type { GridListDropPosition } from '@hamur/ui-core'

/** The state of a tag, its content and its text, as the data attributes show it. */
export interface TagListTagState {
  /** Whether focus is on the tag or inside it. */
  highlighted: boolean
  /** Whether the tag should ignore user interaction. */
  disabled: boolean
  /** Whether the tag can be removed. */
  removable: boolean
  /** Whether the tag is being moved. */
  moving: boolean
  /** Where a dragged tag would land relative to this one. */
  dropTarget: GridListDropPosition | null
  /** Whether the tag is being dragged. */
  dragging: boolean
}
