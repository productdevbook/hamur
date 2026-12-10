import { InjectionToken, inject } from '@angular/core'
import type { Signal } from '@angular/core'
import type {
  Coords,
  HiddenState,
  OverflowEdges,
  ScrollAreaOrientation,
  ScrollAreaRootState,
  Size,
} from '@hamur/ui-core'

/** What `ScrollArea.Root` shares with its parts (upstream's `ScrollAreaRootContext`). */
export interface ScrollAreaRootContextValue {
  cornerSize: Signal<Size>
  thumbSize: Signal<Size>
  hasMeasuredScrollbar: Signal<boolean>
  touchModality: Signal<boolean>
  hovering: Signal<boolean>
  setHovering(hovering: boolean): void
  scrollingX: Signal<boolean>
  scrollingY: Signal<boolean>
  handlePointerDown(event: PointerEvent): void
  handlePointerMove(event: PointerEvent): void
  handlePointerUp(event: PointerEvent): void
  handleScroll(scrollPosition: Coords): void
  disableViewportSnap(): void
  rootId: string
  hiddenState: Signal<HiddenState>
  overflowEdges: Signal<OverflowEdges>
  viewportState: Signal<ScrollAreaRootState>
  overflowEdgeThreshold: Signal<{ xStart: number; xEnd: number; yStart: number; yEnd: number }>
}

/** What `ScrollArea.Viewport` shares with the content. */
export interface ScrollAreaViewportContextValue {
  computeThumbPosition(): void
}

/** What a scrollbar shares with its thumb. */
export interface ScrollAreaScrollbarContextValue {
  orientation: Signal<ScrollAreaOrientation>
}

export const SCROLL_AREA_ROOT = new InjectionToken<ScrollAreaRootContextValue>(
  'BaseUiScrollAreaRoot',
)
export const SCROLL_AREA_VIEWPORT = new InjectionToken<ScrollAreaViewportContextValue>(
  'BaseUiScrollAreaViewport',
)
export const SCROLL_AREA_SCROLLBAR = new InjectionToken<ScrollAreaScrollbarContextValue>(
  'BaseUiScrollAreaScrollbar',
)

export function injectScrollAreaRootContext() {
  const context = inject(SCROLL_AREA_ROOT, { optional: true })
  if (context === null) {
    throw new Error(
      'Base UI: ScrollAreaRootContext is missing. ScrollArea parts must be placed within <ScrollArea.Root>.',
    )
  }
  return context
}

export function injectScrollAreaViewportContext() {
  const context = inject(SCROLL_AREA_VIEWPORT, { optional: true })
  if (context === null) {
    throw new Error(
      'Base UI: ScrollAreaViewportContext missing. ScrollAreaViewport parts must be placed within <ScrollArea.Viewport>.',
    )
  }
  return context
}

export function injectScrollAreaScrollbarContext() {
  const context = inject(SCROLL_AREA_SCROLLBAR, { optional: true })
  if (context === null) {
    throw new Error(
      'Base UI: ScrollAreaScrollbarContext is missing. ScrollAreaScrollbar parts must be placed within <ScrollArea.Scrollbar>.',
    )
  }
  return context
}
