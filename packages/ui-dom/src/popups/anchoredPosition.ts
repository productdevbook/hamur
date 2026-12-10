import { getAlignment, getSide } from '@floating-ui/utils'
import {
  autoUpdate,
  computePosition,
  flip,
  limitShift,
  offset,
  shift,
  size,
} from '@floating-ui/dom'
import type { Middleware, Placement, VirtualElement } from '@floating-ui/dom'
import { DEFAULT_SIDES } from './adaptiveOriginConstants'
import {
  createAnchorMiddleware,
  deepEqual,
  getLogicalSide,
  getPhysicalSide,
  getPositionerStyles,
  resolveCollisionPadding,
} from './anchorPositioning'
import type { Align, Boundary, CollisionAvoidance, OffsetFunction, Side } from './anchorPositioning'

const FACTORIES = { offset, flip, shift, limitShift, size }

type Reference = Element | VirtualElement

export type AnchorOption =
  | Element
  | VirtualElement
  | null
  | { current: Element | null }
  | (() => Element | VirtualElement | null)
  | undefined

/** The positioner's props that place it (01 · Popup layer, positioning). */
export interface AnchoredPositionProps {
  anchor?: AnchorOption
  positionMethod?: 'absolute' | 'fixed' | undefined
  side?: Side | undefined
  sideOffset?: number | OffsetFunction | undefined
  align?: Align | undefined
  alignOffset?: number | OffsetFunction | undefined
  collisionBoundary?: Boundary | undefined
  collisionPadding?: number | Record<string, number> | undefined
  sticky?: boolean | undefined
  arrowPadding?: number | undefined
  disableAnchorTracking?: boolean | undefined
  collisionAvoidance?: CollisionAvoidance | undefined
  /** The `shift()` middleware's cross axis and root boundary (a root context menu's). */
  shift?: { crossAxis: boolean; rootBoundary: 'layoutViewport' } | undefined
}

export interface AnchoredPositionParams {
  props: AnchoredPositionProps
  collisionAvoidance: CollisionAvoidance
  rtl: boolean
  mounted: boolean
  keepMounted: boolean
  /** The store's anchor (the active trigger, or an override). */
  reference: Reference | null
  domReference: Element | null
  floating: HTMLElement | null
  adaptiveOrigin: Middleware | undefined
  /** Preview Card's `inline` middleware: the line of a wrapped link that was hovered. */
  inline?: Middleware | undefined
  /**
   * Locks a flipped placement until the popup unmounts, so it doesn't flip back eagerly while
   * filtering resizes it: `true` locks the side, `'placement'` the alignment too.
   */
  lazyFlip?: boolean | 'placement' | undefined
}

/** What the positioner, the popup and the arrow render. */
export interface AnchoredPositionResult {
  style: string
  side: Side
  align: Align
  anchorHidden: boolean
  arrowStyle: string
  arrowUncentered: boolean
  isPositioned: boolean
}

const kebab = (key: string) =>
  key.startsWith('--') ? key : key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)

export function toStyleText(styles: Record<string, unknown>) {
  let text = ''
  for (const key in styles) {
    const value = styles[key]
    if (value == null) continue
    const unit = typeof value === 'number' && key !== 'opacity' ? `${value}px` : value
    text += `${kebab(key)}: ${unit};`
  }
  return text
}

const resolveAnchor = (value: AnchorOption): Reference | null => {
  const resolved = typeof value === 'function' ? value() : value
  return (resolved && 'current' in resolved ? resolved.current : resolved) || null
}

/**
 * Places a positioner against its anchor with Floating UI (`useAnchorPositioning` and
 * `useFloating` as a class): `sync()` after any change of what `getParams` reads.
 */
export class AnchoredPosition {
  private x = 0
  private y = 0
  private strategy: 'absolute' | 'fixed' = 'absolute'
  private placement: Placement = 'bottom'
  private middlewareData: Record<string, any> = {}
  private positioned = false
  /** Whether the popup was positioned when it closed: an arrow that mounts afterwards positions it once more. */
  private positionedWhenClosed = false
  /** The anchor of the last pass, which a closed popup no longer has. */
  private lastReference: Reference | null = null
  /** The flipped placement `lazyFlip` locked while mounted. */
  private locked: Placement | null = null
  private readonly sizeVars: {
    current: { element: Element; vars: Record<string, string> } | null
  } = { current: null }
  private middleware: ReturnType<typeof createAnchorMiddleware> | undefined
  private version = 0
  private computed = false
  private stop: (() => void) | undefined
  private stopKept: (() => void) | undefined
  private subscribed: unknown[] = []
  private keptKey: unknown[] = []
  private positionReference: Reference | null = null
  private registered: Reference | null = null
  private arrow: Element | null = null
  private last: AnchoredPositionResult | undefined
  private disposed = false
  readonly context: Record<string, any>

  constructor(
    private getParams: () => AnchoredPositionParams,
    private onChange: (result: AnchoredPositionResult) => void,
    extra: { nodeId?: string | undefined; rootStore: unknown; open(): boolean },
  ) {
    const self = () => this
    this.context = {
      get open() {
        return extra.open()
      },
      nodeId: extra.nodeId,
      get placement() {
        return self().renderedPlacement()
      },
      get x() {
        return self().x
      },
      get y() {
        return self().y
      },
      get isPositioned() {
        return self().positioned
      },
      get middlewareData() {
        return self().middlewareData
      },
      elements: {
        get reference() {
          return self().reference()
        },
        get floating() {
          return self().getParams().floating
        },
        get domReference() {
          return self().getParams().domReference
        },
      },
      refs: {
        floating: {
          get current() {
            return self().getParams().floating
          },
        },
        domReference: {
          get current() {
            return self().getParams().domReference
          },
        },
        reference: {
          get current() {
            return self().reference()
          },
        },
        setPositionReference: (node: Reference | null) => this.setPositionReference(node),
      },
      rootStore: extra.rootStore,
      update: () => this.update(),
    }
  }

  private reference() {
    return this.positionReference ?? this.getParams().reference
  }

  private setPositionReference(node: Reference | null) {
    this.positionReference =
      node instanceof Element
        ? {
            getBoundingClientRect: () => node.getBoundingClientRect(),
            getClientRects: () => node.getClientRects(),
            contextElement: node,
          }
        : node
  }

  private renderedPlacement() {
    return this.computed ? this.placement : this.resolvedPlacement().placement
  }

  private resolvedPlacement(): { placement: Placement; side: Side; align: Align } {
    const { props, rtl, lazyFlip } = this.getParams()
    const { locked } = this
    const side = props.side ?? 'bottom'
    const align =
      locked && lazyFlip === 'placement'
        ? ((getAlignment(locked) || 'center') as Align)
        : (props.align ?? 'center')
    const physical = locked ? getSide(locked) : getPhysicalSide(side, rtl)
    return {
      placement: (align === 'center' ? physical : `${physical}-${align}`) as Placement,
      side,
      align,
    }
  }

  private buildMiddleware() {
    const params = this.getParams()
    const { props, collisionAvoidance } = params
    const sideOffset = props.sideOffset ?? 0
    const alignOffset = props.alignOffset ?? 0
    const self = () => this
    const next = createAnchorMiddleware(
      {
        sideParam: props.side ?? 'bottom',
        isRtl: params.rtl,
        sideOffset,
        sideOffsetRef: {
          get current() {
            return self().getParams().props.sideOffset ?? 0
          },
        },
        alignOffsetRef: {
          get current() {
            return self().getParams().props.alignOffset ?? 0
          },
        },
        sideOffsetDep: typeof sideOffset !== 'function' ? sideOffset : 0,
        alignOffsetDep: typeof alignOffset !== 'function' ? alignOffset : 0,
        collisionBoundary: props.collisionBoundary ?? 'clipping-ancestors',
        collisionPadding: resolveCollisionPadding((props.collisionPadding as never) ?? 5),
        collisionAvoidanceSide: collisionAvoidance.side || 'flip',
        collisionAvoidanceAlign: collisionAvoidance.align || 'flip',
        collisionAvoidanceFallbackAxisSide: collisionAvoidance.fallbackAxisSide || 'end',
        shiftCrossAxis: props.shift?.crossAxis ?? false,
        shiftRootBoundary: props.shift?.rootBoundary,
        sticky: props.sticky ?? false,
        placementAlign: this.resolvedPlacement().align,
        arrowPadding: props.arrowPadding ?? 5,
        arrowElementRef: {
          get current() {
            return self().arrow
          },
        },
        mountedRef: {
          get current() {
            return self().getParams().mounted
          },
        },
        sizeVarsRef: this.sizeVars,
        inlineMiddleware: params.inline,
        adaptiveOrigin: params.adaptiveOrigin,
      },
      FACTORIES,
    )
    // Floating UI keeps a middleware until a new one differs deeply (functions by their source).
    if (!this.middleware || !deepEqual(this.middleware, next)) {
      this.middleware = next
    }
    return this.middleware
  }

  private autoUpdateOptions() {
    const disable = this.getParams().props.disableAnchorTracking ?? false
    return {
      ancestorScroll: !disable,
      elementResize: !disable && typeof ResizeObserver !== 'undefined',
      layoutShift: !disable && typeof IntersectionObserver !== 'undefined',
    }
  }

  update = () => this.measure(this.reference())

  private measure(reference: Reference | null) {
    const { floating, props } = this.getParams()
    if (!reference || !floating || this.disposed) return
    this.lastReference = reference
    const current = ++this.version
    const strategy = props.positionMethod ?? 'absolute'
    void computePosition(reference, floating, {
      placement: this.resolvedPlacement().placement,
      strategy,
      middleware: this.middleware ?? this.buildMiddleware(),
    }).then((data) => {
      if (this.disposed || current !== this.version) return
      const { keepMounted, mounted } = this.getParams()
      this.x = data.x
      this.y = data.y
      this.strategy = data.strategy
      this.placement = data.placement
      this.computed = true
      this.middlewareData = data.middlewareData
      this.positioned = !(keepMounted && !mounted)
      this.lock()
      this.emit()
    })
  }

  /** `lazyFlip`: keeps the placement Floating UI flipped to once the popup is positioned. */
  private lock() {
    const { lazyFlip, mounted } = this.getParams()
    const wanted = this.resolvedPlacement()
    const flipped =
      getSide(this.placement) !== getSide(wanted.placement) ||
      (lazyFlip === 'placement' && (getAlignment(this.placement) || 'center') !== wanted.align)
    if (!lazyFlip || !mounted || !this.positioned || !flipped) return
    this.locked = this.placement
    this.buildMiddleware()
  }

  /** Follows the params: the anchor prop, the middleware, the `autoUpdate` subscription. */
  sync() {
    if (this.disposed) return
    const params = this.getParams()
    const { mounted, keepMounted, floating, props } = params
    if (!mounted || !params.lazyFlip) this.locked = null
    if (mounted) this.positionedWhenClosed = false
    if (keepMounted && !mounted && this.positioned) {
      this.positioned = false
      this.positionedWhenClosed = true
      // A closed positioner is seeded again, not left with the measured size of the last open.
      this.sizeVars.current = null
    }
    if (mounted) {
      const anchor = resolveAnchor(props.anchor)
      if (anchor !== this.registered) {
        this.setPositionReference(anchor)
        this.registered = anchor
      }
    }
    const middleware = this.buildMiddleware()
    const reference = this.reference()
    const { placement } = this.resolvedPlacement()
    const key = [reference, floating, placement, middleware, props.positionMethod, keepMounted]
    let pending = false
    if (key.some((value, index) => !Object.is(value, this.subscribed[index]))) {
      this.subscribed = key
      this.stop?.()
      this.stop = undefined
      if (reference && floating) {
        if (keepMounted) {
          pending = true
        } else {
          this.stop = autoUpdate(reference, floating, this.update, this.autoUpdateOptions())
        }
      }
    }
    const options = this.autoUpdateOptions()
    const keptKey = [keepMounted && mounted, reference, floating, options.ancestorScroll]
    if (keptKey.some((value, index) => !Object.is(value, this.keptKey[index]))) {
      this.keptKey = keptKey
      this.stopKept?.()
      this.stopKept = undefined
      if (keepMounted && mounted && reference && floating) {
        // `autoUpdate` runs the pass a changed subscription asks for.
        pending = false
        this.stopKept = autoUpdate(reference, floating, this.update, options)
      }
    }
    if (pending) this.update()
    this.emit()
  }

  setArrow(element: Element | null) {
    if (this.arrow === element) return
    this.arrow = element
    if (this.positioned) queueMicrotask(this.update)
    else if (this.positionedWhenClosed && element) {
      this.positionedWhenClosed = false
      queueMicrotask(() => this.measure(this.reference() ?? this.lastReference))
    }
  }

  result(): AnchoredPositionResult {
    const { props, rtl, floating, adaptiveOrigin } = this.getParams()
    const placement = this.renderedPlacement()
    const physical = getSide(placement)
    const dpr = (floating?.ownerDocument.defaultView ?? window).devicePixelRatio || 1
    const round = (value: number) => Math.round(value * dpr) / dpr
    const floatingStyles: Record<string, unknown> = {
      position: this.strategy,
      left: 0,
      top: 0,
      ...(floating && {
        transform: `translate(${round(this.x)}px, ${round(this.y)}px)`,
        ...(dpr >= 1.5 && { willChange: 'transform' }),
      }),
    }
    const { sideX, sideY } = this.middlewareData.adaptiveOrigin || DEFAULT_SIDES
    const styles = getPositionerStyles({
      isPositioned: this.positioned,
      adaptiveOrigin: !!adaptiveOrigin,
      resolvedPosition: this.positioned ? (props.positionMethod ?? 'absolute') : 'fixed',
      sideX,
      sideY,
      x: this.x,
      y: this.y,
      floatingStyles,
    })
    // What `size()` wrote, so a renderer that rewrites the whole style keeps the measured values.
    const measured = this.sizeVars.current
    if (measured && measured.element === floating) Object.assign(styles, measured.vars)
    const arrow = this.middlewareData.arrow
    return {
      style: toStyleText(styles),
      side: getLogicalSide(props.side ?? 'bottom', physical, rtl),
      align: getAlignment(placement) || 'center',
      anchorHidden: Boolean(this.middlewareData.hide?.referenceHidden),
      arrowStyle: toStyleText({ position: 'absolute', top: arrow?.y, left: arrow?.x }),
      arrowUncentered: arrow?.centerOffset !== 0,
      isPositioned: this.positioned,
    }
  }

  private emit() {
    const next = this.result()
    const last = this.last
    if (
      !last ||
      (Object.keys(next) as (keyof AnchoredPositionResult)[]).some((k) => last[k] !== next[k])
    ) {
      this.last = next
      this.onChange(next)
    }
  }

  dispose() {
    this.disposed = true
    this.stop?.()
    this.stopKept?.()
  }
}
