import type { ComputedRef, ShallowRef } from 'vue'
import type { Placement, VirtualElement } from '@floating-ui/dom'
import type {
  Align,
  Boundary,
  CollisionAvoidance,
  OffsetFunction,
  Side,
} from '@hamur/ui-dom/popups/anchorPositioning'

export type { Align, Boundary, CollisionAvoidance, OffsetFunction, Side }

type ReferenceType = Element | VirtualElement

/** A component instance, as a template ref on a component holds it: its `$el` is the anchor. */
type InstanceAnchor = { $el: Element | null }

export type AnchorProp =
  | Element
  | VirtualElement
  | InstanceAnchor
  | null
  | { current: Element | InstanceAnchor | null }
  | { value: Element | InstanceAnchor | null }
  | (() => Element | VirtualElement | InstanceAnchor | null)
  | undefined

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

/** A positioned popup: its styles, rendered side and alignment, and the context interactions read. */
export interface AnchorPositioning {
  positionerStyles: ComputedRef<Record<string, unknown>>
  arrowStyles: ComputedRef<{
    position: 'absolute'
    top: string | undefined
    left: string | undefined
  }>
  arrowRef: (element: Element | null) => void
  arrowUncentered: ComputedRef<boolean>
  side: ComputedRef<Side>
  align: ComputedRef<Align>
  physicalSide: ComputedRef<'top' | 'right' | 'bottom' | 'left'>
  anchorHidden: ComputedRef<boolean>
  isPositioned: ShallowRef<boolean>
  context: {
    readonly open: boolean
    readonly nodeId: string | undefined
    readonly defaultPopupId: any
    readonly placement: Placement
    readonly x: number
    readonly y: number
    readonly isPositioned: boolean
    readonly middlewareData: Record<string, any>
    elements: {
      readonly reference: ReferenceType | null
      readonly floating: HTMLElement | null
      readonly domReference: Element | null
    }
    refs: {
      floating: { readonly current: HTMLElement | null }
      domReference: { readonly current: Element | null }
      reference: { readonly current: ReferenceType | null }
      setPositionReference(node: ReferenceType | null): void
    }
    rootStore: any
    update(): void
  }
  update(): void
}
