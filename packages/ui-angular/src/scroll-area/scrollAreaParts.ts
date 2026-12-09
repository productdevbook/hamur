import { ElementRef, computed, inject } from '@angular/core'
import type { Provider } from '@angular/core'
import {
  DISABLE_SCROLLBAR_CLASS_NAME,
  DISABLE_SCROLLBAR_CSS,
  normalizeOverflowEdgeThreshold,
} from '@hamur/ui-core'
import type { ScrollAreaOrientation } from '@hamur/ui-core'
import { scrollAreaPrimitive } from '@hamur/ui-dom/scroll-area'
import type { ScrollAreaApi } from '@hamur/ui-dom/scroll-area'
import { injectDirection } from '../internals/direction'
import { createBaseUiId } from '../internals/ids'
import { useInlineStyle } from '../internals/inlineStyle'
import { derived, injectRoot, instanceOf } from '../internals/primitive'
import type { PartHooks } from '../internals/primitive'
import {
  SCROLL_AREA_ROOT,
  SCROLL_AREA_SCROLLBAR,
  SCROLL_AREA_VIEWPORT,
  injectScrollAreaScrollbarContext,
  injectScrollAreaViewportContext,
} from './context'
import type {
  ScrollAreaRootContextValue,
  ScrollAreaScrollbarContextValue,
  ScrollAreaViewportContextValue,
} from './context'

type PointerEventArg = Parameters<ScrollAreaApi['root']['handlePointerDown']>[0]

/** The contexts are filled by the parts' hooks, which the other parts read. */
export const provideScrollAreaRootContext: Provider = {
  provide: SCROLL_AREA_ROOT,
  useFactory: () => ({}) as ScrollAreaRootContextValue,
}
export const provideScrollAreaViewportContext: Provider = {
  provide: SCROLL_AREA_VIEWPORT,
  useFactory: () => ({}) as ScrollAreaViewportContextValue,
}
export const provideScrollAreaScrollbarContext: Provider = {
  provide: SCROLL_AREA_SCROLLBAR,
  useFactory: () => ({}) as ScrollAreaScrollbarContextValue,
}
export const injectScrollAreaRootValue = () => inject(SCROLL_AREA_ROOT)
export const injectScrollAreaViewportValue = () => inject(SCROLL_AREA_VIEWPORT)
export const injectScrollAreaScrollbarValue = () => inject(SCROLL_AREA_SCROLLBAR)

const pointer = (event: PointerEvent): PointerEventArg => ({
  button: event.button,
  buttons: event.buttons,
  pointerId: event.pointerId,
  clientX: event.clientX,
  clientY: event.clientY,
  pointerType: event.pointerType,
  target: event.target,
  currentTarget: event.currentTarget as Element,
  preventDefault: () => event.preventDefault(),
})

export function injectScrollAreaRoot(_owner?: object): PartHooks {
  const root = injectRoot(scrollAreaPrimitive)
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const direction = injectDirection()
  const rootId = createBaseUiId()
  // The style that hides the native scrollbar of the viewport, rendered as upstream does.
  useInlineStyle({ css: DISABLE_SCROLLBAR_CSS, element: host, beforeOnServer: true })
  const seen = derived(root, (instance, tracker) => instance.view(tracker) as unknown as View)
  const view = computed(() => seen().value)
  const api = () => instanceOf(root).api as unknown as ScrollAreaApi
  const viewportState = derived(
    root,
    (instance, tracker) => instance.part('root' as never, {}).evaluate({}, tracker).state,
  )
  Object.assign(inject(SCROLL_AREA_ROOT), {
    cornerSize: computed(() => view().state.cornerSize),
    thumbSize: computed(() => view().state.thumbSize),
    hasMeasuredScrollbar: computed(() => view().state.hasMeasuredScrollbar),
    touchModality: computed(() => view().state.touchModality),
    hovering: computed(() => view().state.hovering),
    scrollingX: computed(() => view().state.scrollingX),
    scrollingY: computed(() => view().state.scrollingY),
    hiddenState: computed(() => view().state.hiddenState),
    overflowEdges: computed(() => view().state.overflowEdges),
    viewportState: computed(() => viewportState().value as never),
    overflowEdgeThreshold: computed(() =>
      normalizeOverflowEdgeThreshold(view().options.overflowEdgeThreshold as never),
    ),
    rootId,
    setHovering: (hovering: boolean) => api().setHovering(hovering),
    handlePointerDown: (event: PointerEvent) => api().root.handlePointerDown(pointer(event)),
    handlePointerMove: (event: PointerEvent) => api().root.handlePointerMove(pointer(event)),
    handlePointerUp: (event: PointerEvent) => api().root.handlePointerUp(event),
    handleScroll: (coords: any) => api().root.handleScroll(coords),
    disableViewportSnap: () => api().root.disableViewportSnap(),
  } satisfies Partial<ScrollAreaRootContextValue>)
  return {
    root,
    options: () => ({ rootId, renderer: { rtl: direction() === 'rtl' } }),
  }
}

interface View {
  state: Record<string, any>
  options: { overflowEdgeThreshold?: unknown }
}

export function injectScrollAreaViewport(_owner?: object): PartHooks {
  const root = injectRoot(scrollAreaPrimitive)
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  // Before the author's class, as upstream's viewport.
  if (!host.classList.contains(DISABLE_SCROLLBAR_CLASS_NAME)) {
    host.className = `${DISABLE_SCROLLBAR_CLASS_NAME} ${host.className}`.trim()
  }
  Object.assign(inject(SCROLL_AREA_VIEWPORT), {
    computeThumbPosition: () =>
      (instanceOf(root).api as unknown as ScrollAreaApi).viewport.computeThumbPosition(),
  } satisfies Partial<ScrollAreaViewportContextValue>)
  return { root }
}

export function injectScrollAreaContent(_owner?: object): PartHooks {
  injectScrollAreaViewportContext()
  return {}
}

export function injectScrollAreaScrollbar(owner: {
  orientation(): ScrollAreaOrientation
}): PartHooks {
  Object.assign(inject(SCROLL_AREA_SCROLLBAR), {
    orientation: computed(() => owner.orientation()),
  } satisfies Partial<ScrollAreaScrollbarContextValue>)
  // The two scrollbars are two parts: each keeps its own presence.
  return { props: () => ({ key: owner.orientation() }) }
}

export function injectScrollAreaThumb(_owner?: object): PartHooks {
  const scrollbar = injectScrollAreaScrollbarContext()
  return { props: () => ({ orientation: scrollbar.orientation() }) }
}
