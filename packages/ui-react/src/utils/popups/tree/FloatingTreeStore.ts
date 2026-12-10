import { FloatingTreeStore as DomFloatingTreeStore } from '@hamur/ui-dom/popups/floatingTree'
import type { FloatingNodeType, PopupEvents } from '../types'

/**
 * Stores and manages floating elements in a tree structure.
 * This is a backing store for the `FloatingTree` component.
 */
export class FloatingTreeStore extends DomFloatingTreeStore {
  declare public readonly nodesRef: React.RefObject<Array<FloatingNodeType>>

  declare public readonly events: PopupEvents
}
