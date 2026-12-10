import { createPartContext } from '../internals/context'

const viewport = createPartContext<object>(
  'Base UI: ScrollAreaViewportContext missing. ScrollAreaViewport parts must be placed within <ScrollArea.Viewport>.',
)
const scrollbar = createPartContext<{ readonly orientation: 'horizontal' | 'vertical' }>(
  'Base UI: ScrollAreaScrollbarContext is missing. ScrollAreaScrollbar parts must be placed within <ScrollArea.Scrollbar>.',
)

/** Provided by a Viewport: a Content requires it. */
export const ScrollAreaViewportContextProvider = viewport.Context
export const useScrollAreaViewportContext = viewport.use
/** Provided by a Scrollbar: a Thumb takes its orientation. */
export const ScrollAreaScrollbarContextProvider = scrollbar.Context
export const useScrollAreaScrollbarContext = scrollbar.use
