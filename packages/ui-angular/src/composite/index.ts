import type {
  CompositeChangeEventDetails,
  CompositeChangeReason,
  CompositeMapEntry,
  CompositeOrientation,
} from '@hamur/ui-core'
import type { ModifierKey } from '@hamur/ui-dom/popups/compositeRoot'
import type { CompositeGridItemSize } from '@hamur/ui-dom/popups/gridNavigation'
import { Composite, CompositeItem, CompositeRoot } from './parts'

export { Composite, CompositeItem, CompositeRoot }
export type { CompositeItemState, CompositeRootState } from './parts'
export type { CompositeGridItemSize, CompositeMapEntry, CompositeOrientation, ModifierKey }

export type CompositeRootChangeEventReason = CompositeChangeReason
export type CompositeRootChangeEventDetails = CompositeChangeEventDetails

export interface CompositeRootHighlightedIndexChangeEvent {
  index: number
  details: CompositeRootChangeEventDetails
}
