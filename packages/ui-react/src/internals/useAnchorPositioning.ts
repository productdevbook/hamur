'use client'
import * as React from 'react'
import { getSide, getAlignment } from '@floating-ui/utils'
import { useIsoLayoutEffect } from '@hamur/ui-utils/useIsoLayoutEffect'
import { useValueAsRef } from '@hamur/ui-utils/useValueAsRef'
import { useStableCallback } from '@hamur/ui-utils/useStableCallback'
import {
  autoUpdate,
  flip,
  limitShift,
  offset,
  shift as floatingShift,
  size,
} from '@floating-ui/react-dom'
import type {
  Placement,
  VirtualElement,
  Padding,
  Side as PhysicalSide,
  AutoUpdateOptions,
  Middleware,
} from '@floating-ui/react-dom'
import type {
  UseFloatingReturn,
  PositioningInteractionStore,
  PopupPositioningContext,
} from '../utils/popups/types'
import type { FloatingTreeStore } from '../utils/popups/tree/FloatingTreeStore'
import { useBaseUIFloating } from '../utils/popups/positioning/useFloating'
import { useDirection } from './direction-context/DirectionContext'
import { DEFAULT_SIDES } from '../utils/popups/positioning/adaptiveOriginConstants'
import {
  createAnchorMiddleware,
  getLogicalSide,
  getPhysicalSide,
  getPositionerStyles,
  resolveCollisionPadding,
} from '@hamur/ui-dom/popups/anchorPositioning'
import type {
  Align,
  Boundary,
  CollisionAvoidance,
  OffsetFunction,
  Side,
} from '@hamur/ui-dom/popups/anchorPositioning'

export { useFloatingRootStore } from '../utils/popups/floating-root/useFloatingRootStore'
export type { UseFloatingRootStoreOptions } from '../utils/popups/floating-root/useFloatingRootStore'
export type { FloatingRootStore } from '../utils/popups/floating-root/FloatingRootStore'
export type { PositioningInteractionStore } from '../utils/popups/types'

const MIDDLEWARE_FACTORIES = { offset, flip, shift: floatingShift, limitShift, size }

export type { Align, Boundary, CollisionAvoidance, OffsetFunction, Side }

/**
 * Provides standardized anchor positioning behavior for floating elements. Wraps Floating UI's
 * `useFloating` hook.
 */
export function useAnchorPositioning(
  params: UseAnchorPositioningParameters,
): UseAnchorPositioningReturnValue {
  const {
    // Public parameters
    anchor,
    positionMethod = 'absolute',
    side: sideParam = 'bottom',
    sideOffset = 0,
    align = 'center',
    alignOffset = 0,
    collisionBoundary = 'clipping-ancestors',
    collisionPadding: collisionPaddingParam = 5,
    sticky = false,
    arrowPadding = 5,
    disableAnchorTracking = false,
    inline: inlineMiddleware,
    // Private parameters
    keepMounted = false,
    interactionStore,
    mounted,
    collisionAvoidance,
    shift,
    nodeId,
    adaptiveOrigin,
    lazyFlip = false,
    externalTree,
  } = params

  const collisionAvoidanceSide = collisionAvoidance.side || 'flip'
  const collisionAvoidanceAlign = collisionAvoidance.align || 'flip'
  const collisionAvoidanceFallbackAxisSide = collisionAvoidance.fallbackAxisSide || 'end'
  const shiftCrossAxis = shift?.crossAxis ?? false
  const shiftRootBoundary = shift?.rootBoundary

  const anchorFn = typeof anchor === 'function' ? anchor : undefined
  const anchorFnCallback = useStableCallback(anchorFn)
  const anchorDep = anchorFn ? anchorFnCallback : anchor
  const anchorValueRef = useValueAsRef(anchor)
  const mountedRef = useValueAsRef(mounted)

  const direction = useDirection()
  const isRtl = direction === 'rtl'

  const [mountPlacement, setMountPlacement] = React.useState<Placement | null>(null)

  if (!mounted && mountPlacement !== null) {
    setMountPlacement(null)
  }

  const lockAlign = lazyFlip === 'placement'
  const mountSide = mountPlacement ? getSide(mountPlacement) : null
  const mountAlign = mountPlacement && lockAlign ? getAlignment(mountPlacement) || 'center' : null
  const side = mountSide || getPhysicalSide(sideParam, isRtl)

  const placementAlign = mountAlign || align
  const placement = placementAlign === 'center' ? side : (`${side}-${placementAlign}` as Placement)

  const collisionPadding = resolveCollisionPadding(collisionPaddingParam)

  const arrowElementRef = React.useRef<Element | null>(null)

  // Keep these reactive if they're not functions
  const sideOffsetRef = useValueAsRef(sideOffset)
  const alignOffsetRef = useValueAsRef(alignOffset)
  const sideOffsetDep = typeof sideOffset !== 'function' ? sideOffset : 0
  const alignOffsetDep = typeof alignOffset !== 'function' ? alignOffset : 0

  const middleware = createAnchorMiddleware(
    {
      sideParam,
      isRtl,
      sideOffset,
      sideOffsetRef,
      alignOffsetRef,
      sideOffsetDep,
      alignOffsetDep,
      collisionBoundary,
      collisionPadding,
      collisionAvoidanceSide,
      collisionAvoidanceAlign,
      collisionAvoidanceFallbackAxisSide,
      shiftCrossAxis,
      shiftRootBoundary,
      sticky,
      placementAlign,
      arrowPadding,
      arrowElementRef,
      mountedRef,
      inlineMiddleware,
      adaptiveOrigin,
    },
    MIDDLEWARE_FACTORIES,
  )

  useIsoLayoutEffect(() => {
    // Ensure positioning doesn't run initially for `keepMounted` elements that
    // aren't initially open.
    if (!mounted) {
      interactionStore.clearPositioning()
    }
  }, [mounted, interactionStore])

  const autoUpdateOptions: AutoUpdateOptions = React.useMemo(
    () => ({
      ancestorScroll: !disableAnchorTracking,
      elementResize: !disableAnchorTracking && typeof ResizeObserver !== 'undefined',
      layoutShift: !disableAnchorTracking && typeof IntersectionObserver !== 'undefined',
    }),
    [disableAnchorTracking],
  )

  const {
    refs,
    elements,
    x,
    y,
    middlewareData,
    update,
    placement: renderedPlacement,
    context,
    isPositioned,
    floatingStyles: originalFloatingStyles,
  } = useBaseUIFloating({
    rootStore: interactionStore,
    open: keepMounted ? mounted : undefined,
    placement,
    middleware,
    strategy: positionMethod,
    whileElementsMounted: keepMounted
      ? undefined
      : (...args) => autoUpdate(...args, autoUpdateOptions),
    nodeId,
    externalTree,
  })

  // An arrow that mounts or unmounts after the popup is positioned doesn't resize the positioner, so
  // reposition explicitly. Deferred so an anchor that changed in the same commit is registered first.
  // `update` closes over the middleware, so queue the latest one: a stale one resolving last would
  // apply outdated options such as `arrowPadding`.
  const refresh = useStableCallback(update)
  const arrowRef = useStableCallback((element: Element | null) => {
    arrowElementRef.current = element
    if (isPositioned) {
      queueMicrotask(refresh)
    }
  })

  const { sideX, sideY } = middlewareData.adaptiveOrigin || DEFAULT_SIDES

  // Default to `fixed` when not positioned to prevent `autoFocus` scroll jumps.
  // This ensures the popup is inside the viewport initially before it gets positioned.
  const resolvedPosition: 'absolute' | 'fixed' = isPositioned ? positionMethod : 'fixed'

  const floatingStyles = React.useMemo<React.CSSProperties>(() => {
    return getPositionerStyles({
      isPositioned,
      adaptiveOrigin: !!adaptiveOrigin,
      resolvedPosition,
      sideX,
      sideY,
      x,
      y,
      floatingStyles: originalFloatingStyles,
    }) as React.CSSProperties
  }, [adaptiveOrigin, resolvedPosition, sideX, x, sideY, y, originalFloatingStyles, isPositioned])

  const registeredPositionReferenceRef = React.useRef<Element | VirtualElement | null>(null)

  useIsoLayoutEffect(() => {
    if (!mounted) {
      return
    }

    const anchorValue = anchorValueRef.current
    const resolvedAnchor = typeof anchorValue === 'function' ? anchorValue() : anchorValue
    const unwrappedElement =
      (isRef(resolvedAnchor) ? resolvedAnchor.current : resolvedAnchor) || null
    const finalAnchor = unwrappedElement || null

    if (finalAnchor !== registeredPositionReferenceRef.current) {
      refs.setPositionReference(finalAnchor)
      registeredPositionReferenceRef.current = finalAnchor
    }
  }, [mounted, refs, anchorDep, anchorValueRef])

  React.useEffect(() => {
    if (!mounted) {
      return
    }

    const anchorValue = anchorValueRef.current

    // Refs from parent components are set after useLayoutEffect runs and are available in useEffect.
    // Therefore, if the anchor is a ref, we need to update the position reference in useEffect.
    if (typeof anchorValue === 'function') {
      return
    }

    if (isRef(anchorValue) && anchorValue.current !== registeredPositionReferenceRef.current) {
      refs.setPositionReference(anchorValue.current)
      registeredPositionReferenceRef.current = anchorValue.current
    }
  }, [mounted, refs, anchorDep, anchorValueRef])

  React.useEffect(() => {
    if (keepMounted && mounted && elements.reference && elements.floating) {
      return autoUpdate(elements.reference, elements.floating, update, autoUpdateOptions)
    }
    return undefined
  }, [keepMounted, mounted, elements, update, autoUpdateOptions])

  const renderedSide = getSide(renderedPlacement)
  const logicalRenderedSide = getLogicalSide(sideParam, renderedSide, isRtl)
  const renderedAlign = getAlignment(renderedPlacement) || 'center'
  const anchorHidden = Boolean(middlewareData.hide?.referenceHidden)

  // Locks the flipped side, and the alignment too when the consumer opts in, while filtering
  // resizes the popup.
  useIsoLayoutEffect(() => {
    if (
      lazyFlip &&
      mounted &&
      isPositioned &&
      (renderedSide !== side || (lockAlign && renderedAlign !== placementAlign))
    ) {
      setMountPlacement(renderedPlacement)
    }
  }, [
    lazyFlip,
    lockAlign,
    mounted,
    isPositioned,
    renderedPlacement,
    renderedSide,
    renderedAlign,
    side,
    placementAlign,
  ])

  const arrowStyles = React.useMemo(
    () => ({
      position: 'absolute' as const,
      top: middlewareData.arrow?.y,
      left: middlewareData.arrow?.x,
    }),
    [middlewareData.arrow],
  )

  const arrowUncentered = middlewareData.arrow?.centerOffset !== 0

  return React.useMemo(
    () => ({
      positionerStyles: floatingStyles,
      arrowStyles,
      arrowRef,
      arrowUncentered,
      side: logicalRenderedSide,
      align: renderedAlign,
      physicalSide: renderedSide,
      anchorHidden,
      refs,
      context,
      isPositioned,
      update,
    }),
    [
      floatingStyles,
      arrowStyles,
      arrowRef,
      arrowUncentered,
      logicalRenderedSide,
      renderedAlign,
      renderedSide,
      anchorHidden,
      refs,
      context,
      isPositioned,
      update,
    ],
  )
}

function isRef(
  param: Element | VirtualElement | React.RefObject<any> | null | undefined,
): param is React.RefObject<any> {
  return param != null && 'current' in param
}

export interface UseAnchorPositioningSharedParameters {
  /**
   * An element to position the popup against.
   * By default, the popup will be positioned against the trigger.
   */
  anchor?:
    | Element
    | null
    | VirtualElement
    | React.RefObject<Element | null>
    | (() => Element | VirtualElement | null)
    | undefined
  /**
   * Determines which CSS `position` property to use.
   * @default 'absolute'
   */
  positionMethod?: 'absolute' | 'fixed' | undefined
  /**
   * Which side of the anchor element to align the popup against.
   * May automatically change to avoid collisions.
   * @default 'bottom'
   */
  side?: Side | undefined
  /**
   * Distance between the anchor and the popup in pixels.
   * Also accepts a function that returns the distance to read the dimensions of the anchor
   * and positioner elements, along with its side and alignment.
   *
   * The function takes a `data` object parameter with the following properties:
   * - `data.anchor`: the dimensions of the anchor element with properties `width` and `height`.
   * - `data.positioner`: the dimensions of the positioner element with properties `width` and `height`.
   * - `data.side`: which side of the anchor element the positioner is aligned against.
   * - `data.align`: how the positioner is aligned relative to the specified side.
   *
   * @example
   * ```jsx
   * <Positioner
   *   sideOffset={({ side, align, anchor, positioner }) => {
   *     return side === 'top' || side === 'bottom'
   *       ? anchor.height
   *       : anchor.width;
   *   }}
   * />
   * ```
   *
   * @default 0
   */
  sideOffset?: number | OffsetFunction | undefined
  /**
   * How to align the popup relative to the specified side.
   * @default 'center'
   */
  align?: Align | undefined
  /**
   * Additional offset along the alignment axis in pixels.
   * Also accepts a function that returns the offset to read the dimensions of the anchor
   * and positioner elements, along with its side and alignment.
   *
   * The function takes a `data` object parameter with the following properties:
   * - `data.anchor`: the dimensions of the anchor element with properties `width` and `height`.
   * - `data.positioner`: the dimensions of the positioner element with properties `width` and `height`.
   * - `data.side`: which side of the anchor element the positioner is aligned against.
   * - `data.align`: how the positioner is aligned relative to the specified side.
   *
   * @example
   * ```jsx
   * <Positioner
   *   alignOffset={({ side, align, anchor, positioner }) => {
   *     return side === 'top' || side === 'bottom'
   *       ? anchor.width
   *       : anchor.height;
   *   }}
   * />
   * ```
   *
   * @default 0
   */
  alignOffset?: number | OffsetFunction | undefined
  /**
   * An element or a rectangle that delimits the area that the popup is confined to.
   * @default 'clipping-ancestors'
   */
  collisionBoundary?: Boundary | undefined
  /**
   * Additional space to maintain from the edge of the collision boundary.
   * @default 5
   */
  collisionPadding?: Padding | undefined
  /**
   * Whether to maintain the popup in the viewport after
   * the anchor element was scrolled out of view.
   * @default false
   */
  sticky?: boolean | undefined
  /**
   * Minimum distance to maintain between the arrow and the edges of the popup.
   *
   * Use it to prevent the arrow element from hanging out of the rounded corners of a popup.
   * @default 5
   */
  arrowPadding?: number | undefined
  /**
   * Whether to disable the popup from tracking any layout shift of its positioning anchor.
   * @default false
   */
  disableAnchorTracking?: boolean | undefined
  /**
   * Determines how to handle collisions when positioning the popup.
   *
   * `side` controls overflow on the preferred placement axis (`top`/`bottom` or `left`/`right`):
   * - `'flip'`: keep the requested side when it fits; otherwise try the opposite side
   *   (`top` and `bottom`, or `left` and `right`).
   * - `'shift'`: never change side; keep the requested side and move the popup within
   *   the clipping boundary so it stays visible.
   * - `'none'`: do not correct side-axis overflow.
   *
   * `align` controls overflow on the alignment axis (`start`/`center`/`end`):
   * - `'flip'`: keep side, but swap `start` and `end` when the requested alignment overflows.
   * - `'shift'`: keep side and requested alignment, then nudge the popup along the
   *   alignment axis to fit.
   * - `'none'`: do not correct alignment-axis overflow.
   *
   * `fallbackAxisSide` controls fallback behavior on the perpendicular axis when the
   * preferred axis cannot fit:
   * - `'start'`: allow perpendicular fallback and try the logical start side first
   *   (`top` before `bottom`, or `left` before `right` in LTR).
   * - `'end'`: allow perpendicular fallback and try the logical end side first
   *   (`bottom` before `top`, or `right` before `left` in LTR).
   * - `'none'`: do not fallback to the perpendicular axis.
   *
   * When `side` is `'shift'`, explicitly setting `align` only supports `'shift'` or `'none'`.
   * If `align` is omitted, it defaults to `'flip'`.
   *
   * @example
   * ```jsx
   * <Positioner
   *   collisionAvoidance={{
   *     side: 'shift',
   *     align: 'shift',
   *     fallbackAxisSide: 'none',
   *   }}
   * />
   * ```
   *
   */
  collisionAvoidance?: CollisionAvoidance | undefined
}

export interface UseAnchorPositioningParameters extends UseAnchorPositioningSharedParameters {
  keepMounted?: boolean | undefined
  /**
   * The interaction store the popup is positioned with. Components without a popup store create
   * one with `useFloatingRootStore`.
   */
  interactionStore: PositioningInteractionStore
  mounted: boolean
  nodeId?: string | undefined
  adaptiveOrigin?: Middleware | undefined
  collisionAvoidance: CollisionAvoidance
  shift?:
    | {
        crossAxis?: boolean | undefined
        rootBoundary?: 'layoutViewport' | undefined
      }
    | undefined
  /**
   * Locks a flipped placement so it doesn't flip back eagerly while filtering resizes the
   * popup. `true` locks the side only; `'placement'` also locks the alignment.
   */
  lazyFlip?: boolean | 'placement' | undefined
  externalTree?: FloatingTreeStore | undefined
  /**
   * Optional middleware that can replace the measured reference rect before offsets and collision
   * middleware run. Used by Preview Card to position against a specific inline line box.
   */
  inline?: Middleware | undefined
}

export interface UseAnchorPositioningReturnValue {
  positionerStyles: React.CSSProperties
  arrowStyles: React.CSSProperties
  arrowRef: React.RefCallback<Element>
  arrowUncentered: boolean
  side: Side
  align: Align
  physicalSide: PhysicalSide
  anchorHidden: boolean
  refs: UseFloatingReturn['refs']
  context: PopupPositioningContext
  isPositioned: boolean
  update: () => void
}
