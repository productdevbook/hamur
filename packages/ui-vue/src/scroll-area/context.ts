import { inject } from 'vue'
import type { ComputedRef, InjectionKey } from 'vue'
import { getScrollAreaRootState, normalizeOverflowEdgeThreshold } from '@hamur/ui-core'
import type {
  Coords,
  HiddenState,
  OverflowEdgeThreshold,
  OverflowEdgeThresholdInput,
  OverflowEdges,
  ScrollAreaOrientation,
  ScrollAreaRootState,
  Size,
} from '@hamur/ui-core'
import type { ScrollAreaPointerEvent } from '@hamur/ui-dom'
import { scrollAreaPrimitive } from '@hamur/ui-dom/scroll-area'
import type { ScrollAreaApi } from '@hamur/ui-dom/scroll-area'
import { injectInstance, useOption } from '../primitive'

type ElementRef = { current: HTMLDivElement | null }

/** What a custom part reads from the `ScrollArea.Root` it sits in. */
export interface ScrollAreaRootContextValue {
  readonly cornerSize: Size
  /** The viewport measures the sizes itself: this sets nothing. */
  setCornerSize(update: (prev: Size) => Size): void
  readonly thumbSize: Size
  /** The viewport measures the sizes itself: this sets nothing. */
  setThumbSize(update: (prev: Size) => Size): void
  readonly hasMeasuredScrollbar: boolean
  /** The viewport measures the scrollbars itself: this sets nothing. */
  setHasMeasuredScrollbar(measured: boolean): void
  readonly touchModality: boolean
  readonly hovering: boolean
  setHovering(hovering: boolean): void
  readonly scrollingX: boolean
  readonly scrollingY: boolean
  /** The parts' elements are the root's own: these hold nothing. */
  viewportRef: ElementRef
  scrollbarYRef: ElementRef
  thumbYRef: ElementRef
  scrollbarXRef: ElementRef
  thumbXRef: ElementRef
  cornerRef: ElementRef
  handlePointerDown(event: ScrollAreaPointerEvent): void
  handlePointerMove(event: ScrollAreaPointerEvent): void
  handlePointerUp(event: Pick<ScrollAreaPointerEvent, 'pointerId'>): void
  handleScroll(scrollPosition: Coords): void
  disableViewportSnap(): void
  readonly rootId: string | undefined
  readonly hiddenState: HiddenState
  /** The viewport measures the hidden state itself: this sets nothing. */
  setHiddenState(update: (prev: HiddenState) => HiddenState): void
  readonly overflowEdges: OverflowEdges
  /** The viewport measures the edges itself: this sets nothing. */
  setOverflowEdges(update: (prev: OverflowEdges) => OverflowEdges): void
  readonly viewportState: ScrollAreaRootState
  readonly overflowEdgeThreshold: OverflowEdgeThreshold
}

interface View {
  hovering: boolean
  scrollingX: boolean
  scrollingY: boolean
  touchModality: boolean
  hasMeasuredScrollbar: boolean
  cornerSize: Size
  thumbSize: Size
  overflowEdges: OverflowEdges
  hiddenState: HiddenState
}

const select = (
  state: View,
  options: { rootId?: string; overflowEdgeThreshold?: OverflowEdgeThresholdInput },
) => ({
  hovering: state.hovering,
  scrollingX: state.scrollingX,
  scrollingY: state.scrollingY,
  touchModality: state.touchModality,
  hasMeasuredScrollbar: state.hasMeasuredScrollbar,
  cornerSize: state.cornerSize,
  thumbSize: state.thumbSize,
  overflowEdges: state.overflowEdges,
  hiddenState: state.hiddenState,
  rootId: options.rootId,
  threshold: normalizeOverflowEdgeThreshold(options.overflowEdgeThreshold),
})

const inertRef = (): ElementRef => ({ current: null })

/** The nearest `ScrollArea.Root`'s context; it throws outside one. */
export function useScrollAreaRootContext(): ScrollAreaRootContextValue {
  const instance = injectInstance(scrollAreaPrimitive)
  if (!instance) {
    throw new Error(
      'Base UI: ScrollAreaRootContext is missing. ScrollArea parts must be placed within <ScrollArea.Root>.',
    )
  }
  const api = instance.api as unknown as ScrollAreaApi
  const view = useOption(instance, select)
  const refs = {
    viewportRef: inertRef(),
    scrollbarYRef: inertRef(),
    thumbYRef: inertRef(),
    scrollbarXRef: inertRef(),
    thumbXRef: inertRef(),
    cornerRef: inertRef(),
  }
  return {
    ...refs,
    get cornerSize() {
      return view.value.cornerSize
    },
    get thumbSize() {
      return view.value.thumbSize
    },
    get hasMeasuredScrollbar() {
      return view.value.hasMeasuredScrollbar
    },
    get touchModality() {
      return view.value.touchModality
    },
    get hovering() {
      return view.value.hovering
    },
    get scrollingX() {
      return view.value.scrollingX
    },
    get scrollingY() {
      return view.value.scrollingY
    },
    get rootId() {
      return view.value.rootId
    },
    get hiddenState() {
      return view.value.hiddenState
    },
    get overflowEdges() {
      return view.value.overflowEdges
    },
    get overflowEdgeThreshold() {
      return view.value.threshold
    },
    get viewportState() {
      return getScrollAreaRootState(view.value)
    },
    setCornerSize() {},
    setThumbSize() {},
    setHasMeasuredScrollbar() {},
    setHiddenState() {},
    setOverflowEdges() {},
    setHovering: api.setHovering,
    handlePointerDown: api.root.handlePointerDown,
    handlePointerMove: api.root.handlePointerMove,
    handlePointerUp: api.root.handlePointerUp,
    handleScroll: api.root.handleScroll,
    disableViewportSnap: api.root.disableViewportSnap,
  }
}

export interface ScrollAreaViewportContextValue {
  computeThumbPosition(): void
}

export const ScrollAreaViewportKey: InjectionKey<ScrollAreaViewportContextValue> =
  Symbol('ScrollAreaViewport')

export function useScrollAreaViewportContext() {
  const context = inject(ScrollAreaViewportKey, undefined)
  if (context === undefined) {
    throw new Error(
      'Base UI: ScrollAreaViewportContext missing. ScrollAreaViewport parts must be placed within <ScrollArea.Viewport>.',
    )
  }
  return context
}

export const ScrollAreaScrollbarKey: InjectionKey<ComputedRef<ScrollAreaOrientation>> =
  Symbol('ScrollAreaScrollbar')

/** The orientation of the nearest `ScrollArea.Scrollbar`, as a ref. */
export function useScrollAreaScrollbarContext() {
  const context = inject(ScrollAreaScrollbarKey, undefined)
  if (context === undefined) {
    throw new Error(
      'Base UI: ScrollAreaScrollbarContext is missing. ScrollAreaScrollbar parts must be placed within <ScrollArea.Scrollbar>.',
    )
  }
  return context
}

export const DEFAULT_ORIENTATION = 'vertical'
