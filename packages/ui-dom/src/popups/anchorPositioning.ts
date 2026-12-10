import { getAlignment, getSide, getSideAxis } from '@floating-ui/utils'
import type { Rect } from '@floating-ui/utils'
import { ownerDocument, ownerWindow } from '@hamur/ui-utils/owner'
import type { Middleware, MiddlewareState, Side as PhysicalSide } from '@floating-ui/dom'
import { arrow } from './arrow'
import * as CommonPositionerCssVars from './CommonPositionerCssVars'
import { hide } from './hideMiddleware'
import type { RefLike } from './types'

const AVAILABLE_WIDTH_VAR = CommonPositionerCssVars.availableWidth
const AVAILABLE_HEIGHT_VAR = CommonPositionerCssVars.availableHeight

export function getLogicalSide(sideParam: Side, renderedSide: PhysicalSide, isRtl: boolean): Side {
  const isLogicalSideParam = sideParam === 'inline-start' || sideParam === 'inline-end'
  const logicalRight = isRtl ? 'inline-start' : 'inline-end'
  const logicalLeft = isRtl ? 'inline-end' : 'inline-start'
  return (
    {
      top: 'top',
      right: isLogicalSideParam ? logicalRight : 'right',
      bottom: 'bottom',
      left: isLogicalSideParam ? logicalLeft : 'left',
    } satisfies Record<PhysicalSide, Side>
  )[renderedSide]
}

export function getOffsetData(state: MiddlewareState, sideParam: Side, isRtl: boolean) {
  const { rects, placement } = state
  const data = {
    side: getLogicalSide(sideParam, getSide(placement), isRtl),
    align: getAlignment(placement) || 'center',
    anchor: { width: rects.reference.width, height: rects.reference.height },
    positioner: { width: rects.floating.width, height: rects.floating.height },
  } as const
  return data
}

export type Side = 'top' | 'bottom' | 'left' | 'right' | 'inline-end' | 'inline-start'
export type Align = 'start' | 'center' | 'end'
export type Boundary = 'clipping-ancestors' | Element | Element[] | Rect
export type OffsetFunction = (data: {
  side: Side
  align: Align
  anchor: { width: number; height: number }
  positioner: { width: number; height: number }
}) => number

interface SideFlipMode {
  /**
   * How to avoid collisions on the side axis.
   * - `'flip'`: If there is not enough space, place the popup on the opposite side.
   * - `'none'`: Keep the preferred side even if it overflows.
   */
  side?: 'flip' | 'none' | undefined
  /**
   * How to avoid collisions on the align axis.
   * - `'flip'`: If there is not enough space, swap `'start'` and `'end'` alignment.
   * - `'shift'`: Keep the alignment and shift the popup to fit within the boundary.
   * - `'none'`: Keep the preferred alignment even if it overflows.
   */
  align?: 'flip' | 'shift' | 'none' | undefined
  /**
   * If both sides on the preferred axis do not fit, determines whether to fallback
   * to a side on the perpendicular axis and which logical side to prefer.
   * - `'start'`: Prefer the logical start side on the perpendicular axis.
   * - `'end'`: Prefer the logical end side on the perpendicular axis.
   * - `'none'`: Do not fallback to the perpendicular axis.
   */
  fallbackAxisSide?: 'start' | 'end' | 'none' | undefined
}

interface SideShiftMode {
  /**
   * How to avoid collisions on the side axis.
   * - `'shift'`: Keep the preferred side and shift the popup to fit within the boundary.
   * - `'none'`: Keep the preferred side even if it overflows.
   */
  side?: 'shift' | 'none' | undefined
  /**
   * How to avoid collisions on the align axis.
   * - `'shift'`: Keep the alignment and shift the popup to fit within the boundary.
   * - `'none'`: Keep the preferred alignment even if it overflows.
   */
  align?: 'shift' | 'none' | undefined
  /**
   * If both sides on the preferred axis do not fit, determines whether to fallback
   * to a side on the perpendicular axis and which logical side to prefer.
   * - `'start'`: Prefer the logical start side on the perpendicular axis.
   * - `'end'`: Prefer the logical end side on the perpendicular axis.
   * - `'none'`: Do not fallback to the perpendicular axis.
   */
  fallbackAxisSide?: 'start' | 'end' | 'none' | undefined
}

export type CollisionAvoidance = SideFlipMode | SideShiftMode

export type Padding = number | Partial<Record<PhysicalSide, number>>

export function getPhysicalSide(side: Side, isRtl: boolean) {
  return (
    {
      top: 'top',
      right: 'right',
      bottom: 'bottom',
      left: 'left',
      'inline-end': isRtl ? 'left' : 'right',
      'inline-start': isRtl ? 'right' : 'left',
    } satisfies Record<Side, PhysicalSide>
  )[side]
}

export function resolveCollisionPadding(padding: Padding) {
  if (typeof padding === 'number') {
    return { top: padding, right: padding, bottom: padding, left: padding }
  }
  return {
    top: padding?.top || 0,
    right: padding?.right || 0,
    bottom: padding?.bottom || 0,
    left: padding?.left || 0,
  }
}

/** Floating UI's middleware creators. An adapter may wrap them, for example to memoize. */
export interface MiddlewareFactories {
  offset(options: (state: MiddlewareState) => any, deps?: any): Middleware
  flip(options: (state: MiddlewareState) => any, deps?: any): Middleware
  shift(options: any, deps?: any): Middleware
  limitShift(options: (state: MiddlewareState) => any, deps?: any): any
  size(
    options: {
      apply(state: MiddlewareState & { availableWidth: number; availableHeight: number }): void
      [key: string]: unknown
    },
    deps?: any,
  ): Middleware
}

export interface AnchorMiddlewareParams {
  sideParam: Side
  isRtl: boolean
  sideOffset: number | OffsetFunction
  sideOffsetRef: RefLike<number | OffsetFunction>
  alignOffsetRef: RefLike<number | OffsetFunction>
  sideOffsetDep: number
  alignOffsetDep: number
  collisionBoundary: Boundary
  collisionPadding: ReturnType<typeof resolveCollisionPadding>
  collisionAvoidanceSide: string
  collisionAvoidanceAlign: string
  collisionAvoidanceFallbackAxisSide: string
  shiftCrossAxis: boolean
  shiftRootBoundary: 'layoutViewport' | undefined
  sticky: boolean
  placementAlign: Align
  arrowPadding: number
  arrowElementRef: RefLike<Element | null>
  mountedRef: RefLike<boolean>
  /** Receives the size vars `size()` writes on the floating element, for a style that carries them. */
  sizeVarsRef?: { current: { element: Element; vars: Record<string, string> } | null } | undefined
  inlineMiddleware: Middleware | undefined
  adaptiveOrigin: Middleware | undefined
}

/** Floating UI's `deepEqual` (`@floating-ui/react-dom`): functions are equal by their source. */
export function deepEqual(a: any, b: any): boolean {
  if (a === b) {
    return true
  }
  if (typeof a !== typeof b) {
    return false
  }
  if (typeof a === 'function' && a.toString() === b.toString()) {
    return true
  }
  if (a && b && typeof a === 'object') {
    if (Array.isArray(a)) {
      return a.length === b.length && a.every((value, index) => deepEqual(value, b[index]))
    }
    const keys = Object.keys(a)
    if (keys.length !== Object.keys(b).length) {
      return false
    }
    return keys.every((key) => Object.hasOwn(b, key) && deepEqual(a[key], b[key]))
  }
  // Both NaN.
  // oxlint-disable-next-line no-self-compare
  return a !== a && b !== b
}

export function createAnchorMiddleware(
  params: AnchorMiddlewareParams,
  factories: MiddlewareFactories,
) {
  const {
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
    sizeVarsRef,
    inlineMiddleware,
    adaptiveOrigin,
  } = params

  // Create a bias to the preferred side.
  // On iOS, when the mobile software keyboard opens, the input is exactly centered
  // in the viewport, but this can cause it to flip to the top undesirably.
  // The bias is only applied to `flip()` so it doesn't shift the resting position
  // computed by `shift()` and `size()` away from the requested `collisionPadding`.
  const bias = 1
  const biasTop = sideParam === 'bottom' ? bias : 0
  const biasBottom = sideParam === 'top' ? bias : 0
  const biasLeft = sideParam === 'right' ? bias : 0
  const biasRight = sideParam === 'left' ? bias : 0

  const commonCollisionProps = {
    boundary: collisionBoundary === 'clipping-ancestors' ? 'clippingAncestors' : collisionBoundary,
    padding: collisionPadding,
  } as const

  const middleware: Array<Middleware | null | undefined> = []

  if (inlineMiddleware) {
    middleware.push(inlineMiddleware)
  }

  middleware.push(
    factories.offset(
      (state) => {
        const data = getOffsetData(state, sideParam, isRtl)

        const sideAxis =
          typeof sideOffsetRef.current === 'function'
            ? sideOffsetRef.current(data)
            : sideOffsetRef.current
        const alignAxis =
          typeof alignOffsetRef.current === 'function'
            ? alignOffsetRef.current(data)
            : alignOffsetRef.current

        return {
          mainAxis: sideAxis,
          crossAxis: alignAxis,
          alignmentAxis: alignAxis,
        }
      },
      [sideOffsetDep, alignOffsetDep, isRtl, sideParam],
    ),
  )

  const shiftDisabled = collisionAvoidanceAlign === 'none' && collisionAvoidanceSide !== 'shift'
  const crossAxisShiftEnabled =
    !shiftDisabled && (sticky || shiftCrossAxis || collisionAvoidanceSide === 'shift')

  const flipOptions = {
    ...commonCollisionProps,
    // Ensure the popup flips if it's been limited by its --available-height and it resizes.
    // Since the size() padding is smaller than the flip() padding, flip() will take precedence.
    padding: {
      top: collisionPadding.top + bias + biasTop,
      right: collisionPadding.right + bias + biasRight,
      bottom: collisionPadding.bottom + bias + biasBottom,
      left: collisionPadding.left + bias + biasLeft,
    },
    mainAxis: !shiftCrossAxis && collisionAvoidanceSide === 'flip',
    crossAxis: collisionAvoidanceAlign === 'flip' ? ('alignment' as const) : false,
    fallbackAxisSideDirection: collisionAvoidanceFallbackAxisSide,
  }
  const flipMiddleware =
    collisionAvoidanceSide === 'none'
      ? null
      : factories.flip(
          // Once size() has run in this pass (it may have raised the cap), accept its new cap.
          ({ middlewareData }) =>
            middlewareData.size ? { ...flipOptions, padding: collisionPadding } : flipOptions,
          [flipOptions],
        )
  const shiftMiddleware = shiftDisabled
    ? null
    : factories.shift(
        {
          ...commonCollisionProps,
          // Use the Layout Viewport to avoid shifting around when pinch-zooming.
          rootBoundary: shiftRootBoundary,
          mainAxis: collisionAvoidanceAlign !== 'none',
          crossAxis: crossAxisShiftEnabled,
          limiter:
            sticky || shiftCrossAxis
              ? undefined
              : factories.limitShift((limitData) => {
                  if (!arrowElementRef.current) {
                    return {}
                  }
                  const { width, height } = arrowElementRef.current.getBoundingClientRect()
                  const sideAxis = getSideAxis(getSide(limitData.placement))
                  const arrowSize = sideAxis === 'y' ? width : height
                  const offsetAmount =
                    sideAxis === 'y'
                      ? collisionPadding.left + collisionPadding.right
                      : collisionPadding.top + collisionPadding.bottom
                  return {
                    offset: arrowSize / 2 + offsetAmount / 2,
                  }
                }),
        },
        [
          commonCollisionProps,
          sticky,
          shiftCrossAxis,
          shiftRootBoundary,
          collisionPadding,
          collisionAvoidanceAlign,
        ],
      )

  // https://floating-ui.com/docs/flip#combining-with-shift
  // Keyed on the alignment actually being requested, not the raw prop: a locked alignment can
  // differ from `align`, and the ordering has to match the placement that is asked for.
  if (
    collisionAvoidanceSide === 'shift' ||
    collisionAvoidanceAlign === 'shift' ||
    placementAlign === 'center'
  ) {
    middleware.push(shiftMiddleware, flipMiddleware)
  } else {
    middleware.push(flipMiddleware, shiftMiddleware)
  }

  middleware.push(
    factories.size({
      ...commonCollisionProps,
      apply({ elements: { floating }, availableWidth, availableHeight, rects }) {
        if (!mountedRef.current) {
          return
        }

        const floatingStyle = floating.style
        floatingStyle.setProperty(AVAILABLE_WIDTH_VAR, `${availableWidth}px`)
        floatingStyle.setProperty(AVAILABLE_HEIGHT_VAR, `${availableHeight}px`)

        // Snap anchor dimensions to device pixels to ensure the popup's visual width matches the anchor's one.
        const dpr = ownerWindow(floating).devicePixelRatio || 1
        const { x, y, width, height } = rects.reference
        const anchorWidth = (Math.round((x + width) * dpr) - Math.round(x * dpr)) / dpr
        const anchorHeight = (Math.round((y + height) * dpr) - Math.round(y * dpr)) / dpr

        floatingStyle.setProperty(CommonPositionerCssVars.anchorWidth, `${anchorWidth}px`)
        floatingStyle.setProperty(CommonPositionerCssVars.anchorHeight, `${anchorHeight}px`)
        if (sizeVarsRef) {
          sizeVarsRef.current = {
            element: floating,
            vars: {
              [AVAILABLE_WIDTH_VAR]: `${availableWidth}px`,
              [AVAILABLE_HEIGHT_VAR]: `${availableHeight}px`,
              [CommonPositionerCssVars.anchorWidth]: `${anchorWidth}px`,
              [CommonPositionerCssVars.anchorHeight]: `${anchorHeight}px`,
            },
          }
        }
      },
    }),
    arrow(
      (state) => ({
        // `transform-origin` calculations rely on an element existing. If the arrow hasn't been set,
        // we'll create a fake element.
        element:
          arrowElementRef.current || ownerDocument(state.elements.floating).createElement('div'),
        // No padding for the fake arrow: it would displace aligned popups on narrow anchors.
        padding: arrowElementRef.current ? arrowPadding : 0,
      }),
      [arrowPadding],
    ),
    {
      name: 'transformOrigin',
      fn(state) {
        const {
          elements: { floating },
          middlewareData,
          placement: renderedPlacement,
          platform,
          rects,
          y,
        } = state

        const renderedSide = getSide(renderedPlacement)
        const renderedAlign = getAlignment(renderedPlacement)
        const isVertical = getSideAxis(renderedSide) === 'y'
        const arrowEl = arrowElementRef.current

        const sideOffsetValue =
          typeof sideOffset === 'function'
            ? sideOffset(getOffsetData(state, sideParam, isRtl))
            : sideOffset

        // An aligned arrowless popup grows from its aligned edge, until a shift (beyond subpixel)
        // breaks its alignment with the anchor. Everything else grows from the arrow, real or fake.
        let crossOrigin: string
        if (
          !arrowEl &&
          renderedAlign &&
          Math.abs(isVertical ? middlewareData.shift?.x || 0 : middlewareData.shift?.y || 0) <= 1
        ) {
          // The platform direction, not `isRtl`: it must match what Floating UI placed with.
          crossOrigin =
            (renderedAlign === 'start') === (isVertical && platform.isRTL?.(floating) === true)
              ? '100%'
              : '0%'
        } else {
          const arrowOffset = isVertical
            ? middlewareData.arrow?.x || 0
            : middlewareData.arrow?.y || 0
          const arrowSize = isVertical ? arrowEl?.clientWidth || 0 : arrowEl?.clientHeight || 0
          crossOrigin = `${arrowOffset + arrowSize / 2}px`
        }

        // Side axis: the anchor-facing edge, or the anchor's center when the popup overlaps it.
        let sideOrigin =
          renderedSide === 'top' || renderedSide === 'left'
            ? `calc(100% + ${sideOffsetValue}px)`
            : `${-sideOffsetValue}px`
        if (
          crossAxisShiftEnabled &&
          isVertical &&
          Math.abs(middlewareData.shift?.y || 0) > sideOffsetValue
        ) {
          sideOrigin = `${rects.reference.y + rects.reference.height / 2 - y}px`
        }

        floating.style.setProperty(
          CommonPositionerCssVars.transformOrigin,
          isVertical ? `${crossOrigin} ${sideOrigin}` : `${sideOrigin} ${crossOrigin}`,
        )

        return {}
      },
    },
    hide,
    adaptiveOrigin,
  )

  return middleware
}

export interface PositionerStylesParams {
  isPositioned: boolean
  adaptiveOrigin: boolean
  resolvedPosition: 'absolute' | 'fixed'
  sideX: string
  sideY: string
  x: number
  y: number
  /** Floating UI's styles; each adapter types them as its own style object. */
  floatingStyles: object
}

export function getPositionerStyles(params: PositionerStylesParams) {
  const {
    isPositioned,
    adaptiveOrigin,
    resolvedPosition,
    sideX,
    sideY,
    x,
    y,
    floatingStyles: originalFloatingStyles,
  } = params

  let base: Record<string, unknown>
  if (!isPositioned) {
    // Until a position for the current open is computed, ignore any coordinates retained from a
    // previous open (or from a pass that measured the hidden popup as 0x0). Rendering the
    // full-size popup at such stale coordinates can overflow the layout viewport, which makes
    // mobile Chrome zoom the page out and reflow everything the popup is anchored to.
    base = { position: resolvedPosition, top: 0, left: 0 }
  } else if (adaptiveOrigin) {
    base = { position: resolvedPosition, [sideX]: x, [sideY]: y }
  } else {
    base = { ...originalFloatingStyles, position: resolvedPosition }
  }

  // Seed the available size vars so consumer `max-height: min(x, var(--available-height))` rules
  // resolve to a valid length on the first positioning pass, before `size()` writes the real
  // values. Without a fallback the unresolved `var()` invalidates the whole declaration, so the
  // popup is measured unconstrained while `flip()` picks its side, against the full content
  // height rather than the capped one. Seeded unconditionally (not only while `!isPositioned`):
  // the keys must stay present with a constant value so React's per-property style diff never
  // rewrites them after mount, preserving the px values `size()` sets imperatively. Moving them
  // into the `!isPositioned` branch makes React remove them once positioned, wiping `size()`'s
  // values and leaving the popup unconstrained.
  base[AVAILABLE_WIDTH_VAR] = '100vw'
  base[AVAILABLE_HEIGHT_VAR] = '100vh'

  if (!isPositioned) {
    base.opacity = 0
  }
  return base
}
