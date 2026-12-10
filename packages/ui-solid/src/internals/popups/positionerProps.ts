import type { VirtualElement } from '@floating-ui/dom'
import type {
  Align,
  Boundary,
  CollisionAvoidance,
  OffsetFunction,
  Side,
} from '@hamur/ui-dom/popups/anchorPositioning'

export type { Align, Boundary, CollisionAvoidance, OffsetFunction, Side }

export type AnchorProp =
  | Element
  | VirtualElement
  | null
  | { current: Element | null }
  | (() => Element | VirtualElement | null)
  | undefined

/** The positioning props of a Positioner part. */
export interface AnchorPositioningProps {
  /** An element to position the popup against. By default, the trigger. */
  anchor?: AnchorProp
  /** Which CSS `position` to use. @default 'absolute' */
  positionMethod?: 'absolute' | 'fixed' | undefined
  /** Which side of the anchor to align the popup against. @default 'bottom' */
  side?: Side | undefined
  sideOffset?: number | OffsetFunction | undefined
  /** @default 'center' */
  align?: Align | undefined
  alignOffset?: number | OffsetFunction | undefined
  /** @default 'clipping-ancestors' */
  collisionBoundary?: Boundary | undefined
  /** @default 5 */
  collisionPadding?: number | Record<string, number> | undefined
  sticky?: boolean | undefined
  /** @default 5 */
  arrowPadding?: number | undefined
  disableAnchorTracking?: boolean | undefined
  collisionAvoidance?: CollisionAvoidance | undefined
}
