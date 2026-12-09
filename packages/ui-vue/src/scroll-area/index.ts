import { computed, h, provide } from 'vue'
import { DISABLE_SCROLLBAR_CLASS_NAME, DISABLE_SCROLLBAR_CSS } from '@hamur/ui-core'
import type {
  Coords,
  HiddenState,
  OverflowEdges,
  ScrollAreaOrientation,
  ScrollAreaRootState,
  Size,
} from '@hamur/ui-core'
import { scrollAreaPrimitive, scrollAreaTags } from '@hamur/ui-dom/scroll-area'
import type { ScrollAreaApi } from '@hamur/ui-dom/scroll-area'
import { useCSPContext } from '../csp-provider'
import { useDirection } from '../direction-provider'
import { useBaseUiId } from '../internals'
import { createBareParts } from '../primitive'
import type { PartLife, RootCapability } from '../primitive'
import { createStyleApplier } from '../style'
import {
  DEFAULT_ORIENTATION,
  ScrollAreaScrollbarKey,
  ScrollAreaViewportKey,
  useScrollAreaScrollbarContext,
  useScrollAreaViewportContext,
} from './context'

export {
  useScrollAreaRootContext,
  useScrollAreaScrollbarContext,
  useScrollAreaViewportContext,
} from './context'
export type { ScrollAreaRootContextValue, ScrollAreaViewportContextValue } from './context'
export type { Coords, HiddenState, OverflowEdges, ScrollAreaRootState, Size }

export interface ScrollAreaViewportState extends ScrollAreaRootState {}
export interface ScrollAreaContentState extends ScrollAreaRootState {}
export interface ScrollAreaScrollbarState extends ScrollAreaRootState {
  hovering: boolean
  scrolling: boolean
  orientation: ScrollAreaOrientation
}
export interface ScrollAreaThumbState {
  scrolling: boolean
  orientation: ScrollAreaOrientation
}
export interface ScrollAreaCornerState {}

const LTR = { rtl: false }
const RTL = { rtl: true }

/**
 * The root's id (it names the viewport's and scrollbars' `data-id`) and direction, and the
 * `<style>` that hides the native scrollbars, rendered before the root unless the CSP provider
 * disables style elements.
 */
const scrollAreaRoot: RootCapability = {
  props: {},
  before() {
    const direction = useDirection()
    const rootId = useBaseUiId()
    return () => ({ rootId: rootId.value, renderer: direction.value === 'rtl' ? RTL : LTR })
  },
  setup(_instance, _props, _attrs, expose) {
    const csp = useCSPContext()
    let root: Element | undefined
    expose({
      get $el() {
        return root ?? null
      },
      rootRef: {
        get current() {
          return (root as HTMLElement | undefined) ?? null
        },
      },
    })
    return {
      attrs: (rest) => rest,
      after: () => [],
      element: (element) => void (root = element),
      // `nonce` is written as `^nonce`: Vue sets a `nonce` prop as a DOM property, which browsers
      // do not show as an attribute.
      start: () =>
        csp.value.disableStyleElements
          ? []
          : [h('style', { '^nonce': csp.value.nonce }, DISABLE_SCROLLBAR_CSS)],
    }
  },
}

/** The class that hides the native scrollbar goes with the author's, and the scroll snap type the thumb drag sets stays. */
const viewportLife: PartLife = (instance, props, _attrs, element) => {
  const api = instance.api as unknown as ScrollAreaApi
  provide(ScrollAreaViewportKey, {
    computeThumbPosition: () => api.viewport.computeThumbPosition(),
  })
  return {
    style: createStyleApplier(() => element() as HTMLElement | null),
    props: new Proxy(props, {
      get(target, name, receiver) {
        if (name !== 'className') return Reflect.get(target, name, receiver)
        const own = target.className
        return (state: unknown) => {
          const resolved = typeof own === 'function' ? own(state) : own
          return resolved
            ? `${DISABLE_SCROLLBAR_CLASS_NAME} ${resolved}`
            : DISABLE_SCROLLBAR_CLASS_NAME
        }
      },
    }),
  }
}

const contentLife: PartLife = () => {
  useScrollAreaViewportContext()
}

/** A thumb takes its scrollbar's orientation. */
const scrollbarLife: PartLife = (_instance, props) => {
  provide(
    ScrollAreaScrollbarKey,
    computed(() => (props.orientation as ScrollAreaOrientation | undefined) ?? DEFAULT_ORIENTATION),
  )
}

const thumbLife: PartLife = (_instance, props) => {
  const orientation = useScrollAreaScrollbarContext()
  return {
    props: new Proxy(props, {
      get: (target, name, receiver) =>
        name === 'orientation' ? orientation.value : Reflect.get(target, name, receiver),
    }),
  }
}

const parts = createBareParts(scrollAreaPrimitive, scrollAreaTags, scrollAreaRoot, {
  viewport: viewportLife,
  content: contentLife,
  scrollbar: scrollbarLife,
  thumb: thumbLife,
})

/** Groups all parts of the scroll area. Renders a `<div>` element. */
export const ScrollAreaRoot = parts.Root

/** The scrollable container. Renders a `<div>` element. */
export const ScrollAreaViewport = parts.Viewport

/** A container for the content of the scroll area. Renders a `<div>` element. */
export const ScrollAreaContent = parts.Content

/** A vertical or horizontal scrollbar for the scroll area. Renders a `<div>` element. */
export const ScrollAreaScrollbar = parts.Scrollbar

/** The draggable part of the scrollbar that indicates the current scroll position. Renders a `<div>` element. */
export const ScrollAreaThumb = parts.Thumb

/** The corner where the vertical and horizontal scrollbars meet. Renders a `<div>` element. */
export const ScrollAreaCorner = parts.Corner

export const ScrollAreaRootDataAttributes = {
  /** Present when the user scrolls inside the scroll area. */
  scrolling: 'data-scrolling',
  /** Present when the scroll area content is wider than the viewport. */
  hasOverflowX: 'data-has-overflow-x',
  /** Present when the scroll area content is taller than the viewport. */
  hasOverflowY: 'data-has-overflow-y',
  /** Present when there is overflow on the horizontal start side. */
  overflowXStart: 'data-overflow-x-start',
  /** Present when there is overflow on the horizontal end side. */
  overflowXEnd: 'data-overflow-x-end',
  /** Present when there is overflow on the vertical start side. */
  overflowYStart: 'data-overflow-y-start',
  /** Present when there is overflow on the vertical end side. */
  overflowYEnd: 'data-overflow-y-end',
} as const
export const ScrollAreaViewportDataAttributes = ScrollAreaRootDataAttributes
export const ScrollAreaContentDataAttributes = ScrollAreaRootDataAttributes
export const ScrollAreaScrollbarDataAttributes = {
  /** Indicates the orientation of the scrollbar. */
  orientation: 'data-orientation',
  /** Present when the pointer is over the scroll area. */
  hovering: 'data-hovering',
  ...ScrollAreaRootDataAttributes,
} as const
export const ScrollAreaThumbDataAttributes = {
  /** Indicates the orientation of the scrollbar. */
  orientation: 'data-orientation',
  /** Present when the user scrolls inside the scroll area. */
  scrolling: 'data-scrolling',
} as const
export const ScrollAreaRootCssVars = {
  /** The scroll area's corner height. */
  scrollAreaCornerHeight: '--scroll-area-corner-height',
  /** The scroll area's corner width. */
  scrollAreaCornerWidth: '--scroll-area-corner-width',
} as const
export const ScrollAreaScrollbarCssVars = {
  /** The scroll area thumb's height. */
  scrollAreaThumbHeight: '--scroll-area-thumb-height',
  /** The scroll area thumb's width. */
  scrollAreaThumbWidth: '--scroll-area-thumb-width',
} as const
export const ScrollAreaViewportCssVars = {
  /** The distance from the horizontal start edge of the viewport to its overflow. */
  scrollAreaOverflowXStart: '--scroll-area-overflow-x-start',
  scrollAreaOverflowXEnd: '--scroll-area-overflow-x-end',
  scrollAreaOverflowYStart: '--scroll-area-overflow-y-start',
  scrollAreaOverflowYEnd: '--scroll-area-overflow-y-end',
} as const

export const ScrollArea = {
  Root: ScrollAreaRoot,
  Viewport: ScrollAreaViewport,
  Scrollbar: ScrollAreaScrollbar,
  Content: ScrollAreaContent,
  Thumb: ScrollAreaThumb,
  Corner: ScrollAreaCorner,
}
