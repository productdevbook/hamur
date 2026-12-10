import { untrack } from 'svelte'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { marqueePrimitive } from '@hamur/ui-dom/marquee'
import type { MarqueeApi } from '@hamur/ui-dom/marquee'
import { useLabelled } from '../clipboard/labelled'
import { attachRootAfterParts } from '../internals/lateRoot.svelte'
import {
  detachedInstance,
  provideInstance,
  useInstance,
  useSelect,
} from '../internals/primitive.svelte'

type Props = Record<string | symbol, any>
type Hooked = { slot: () => Props; rest: () => Props }

const selectSnapshot = (state: { snapshot: unknown }) => state.snapshot
const selectPlaying = (state: { playing: unknown }) => state.playing

/** The Root's own parts are inside a Root: `outside` is the option of a part rendered without one. */
export const useMarqueeRootOptions = (_uid: string) => () => ({ outside: false })

/** After every commit of the Root, the controller measures, runs the motion and checks. */
export function useMarqueeRoot(
  instance: AnyInstance,
  _uid: string,
  options: () => Props,
  restProps: () => Props,
) {
  attachRootAfterParts(instance)
  const snapshot = useSelect(instance, selectSnapshot)
  const playing = useSelect(instance, selectPlaying)
  $effect(() => {
    void options()
    void snapshot.value
    void playing.value
    untrack(() => (instance.api as unknown as MarqueeApi).sync())
  })
  return restProps
}

let outside: AnyInstance | undefined

/** A part outside a Root renders on an instance of its own: no state, and it warns. */
export function useMarqueeOutside() {
  if (useInstance('marquee')) return
  if (!outside) {
    outside = detachedInstance(marqueePrimitive) as AnyInstance
    outside.update({ outside: true } as never)
  }
  provideInstance(outside)
}

export function useMarqueePart(slotProps: () => Props, rest: () => Props): Hooked {
  useMarqueeOutside()
  return { slot: slotProps, rest }
}

/** The author's `aria-label` and `aria-labelledby` name the PlayControl. */
export function useMarqueePlayControl(slotProps: () => Props, rest: () => Props): Hooked {
  useMarqueeOutside()
  return useLabelled(slotProps, rest)
}
