import { getContext, setContext } from 'svelte'
import { DISABLE_SCROLLBAR_CLASS_NAME } from '@hamur/ui-core'
import { useDirection } from '../internals/direction.svelte'
import { useInstance } from '../internals/primitive.svelte'
import { toClassString } from '../internals/render'

type Props = Record<string | symbol, any>
type Hooked = { slot: () => Props; rest: () => Props }

const viewportKey = Symbol('ScrollAreaViewport')
const scrollbarKey = Symbol('ScrollAreaScrollbar')

/** The root's generated id names the viewport's and the scrollbars' `data-id`. */
export function useScrollAreaRoot(uid: string) {
  return () => ({ rootId: `base-ui-${uid}` })
}

export function useScrollAreaRenderer(_uid?: string, _rest?: () => unknown) {
  const direction = useDirection()
  return () => ({ rtl: direction.value === 'rtl' })
}

function requireRoot() {
  if (!useInstance('scroll-area')) {
    throw new Error(
      'Base UI: ScrollAreaRootContext is missing. ScrollArea parts must be placed within <ScrollArea.Root>.',
    )
  }
}

/** The viewport hides the native scrollbars with its class, before the author's. */
export function useScrollAreaViewport(slotProps: () => Props, rest: () => Props): Hooked {
  requireRoot()
  setContext(viewportKey, true)
  return {
    slot: slotProps,
    rest: () => {
      const { class: own, ...others } = rest()
      return {
        ...others,
        class: (state: unknown) =>
          toClassString([
            DISABLE_SCROLLBAR_CLASS_NAME,
            typeof own === 'function' ? own(state) : own,
          ]),
      }
    },
  }
}

export function useScrollAreaContent(slotProps: () => Props, rest: () => Props): Hooked {
  requireRoot()
  if (!getContext(viewportKey)) {
    throw new Error(
      'Base UI: ScrollAreaViewportContext missing. ScrollAreaViewport parts must be placed within <ScrollArea.Viewport>.',
    )
  }
  return { slot: slotProps, rest }
}

export function useScrollAreaScrollbar(slotProps: () => Props, rest: () => Props): Hooked {
  requireRoot()
  setContext(scrollbarKey, {
    get orientation() {
      return slotProps().orientation ?? 'vertical'
    },
  })
  return { slot: slotProps, rest }
}

/** A thumb takes its scrollbar's orientation. */
export function useScrollAreaThumb(slotProps: () => Props, rest: () => Props): Hooked {
  requireRoot()
  const scrollbar = getContext<{ readonly orientation: string } | undefined>(scrollbarKey)
  if (!scrollbar) {
    throw new Error(
      'Base UI: ScrollAreaScrollbarContext is missing. ScrollAreaScrollbar parts must be placed within <ScrollArea.Scrollbar>.',
    )
  }
  return { slot: () => ({ ...slotProps(), orientation: scrollbar.orientation }), rest }
}
