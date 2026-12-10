import { untrack } from 'svelte'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { getCarouselStateModel } from '@hamur/ui-dom/carousel'
import type { CarouselApi } from '@hamur/ui-dom/carousel'
import { useLabelled } from '../clipboard/labelled'
import { attachRootAfterParts } from '../internals/lateRoot.svelte'
import { useSelect } from '../internals/primitive.svelte'

type Props = Record<string | symbol, any>
type Hooked = { slot: () => Props; rest: () => Props }

const selectRotation = (state: { rotation: unknown }) => state.rotation
const selectPlaying = (state: { playing: unknown }) => state.playing
const selectControls = (state: { autoplayControls: unknown }) => state.autoplayControls

/** After every commit of the Root, the controller aligns, runs the rotation and checks. */
export function useCarouselRoot(
  instance: AnyInstance,
  _uid: string,
  options: () => Props,
  restProps: () => Props,
) {
  attachRootAfterParts(instance)
  const model = useSelect(instance, getCarouselStateModel)
  const rotation = useSelect(instance, selectRotation)
  const playing = useSelect(instance, selectPlaying)
  const controls = useSelect(instance, selectControls)
  $effect(() => {
    void options()
    void controls.value
    void model.value
    void rotation.value
    void playing.value
    untrack(() => (instance.api as unknown as CarouselApi).sync())
  })
  return restProps
}

/** A Slide's key is its part's id: a unique string, kept for the part's life. */
export function useCarouselSlide(slotProps: () => Props, rest: () => Props, uid: string): Hooked {
  const labelled = useLabelled(slotProps, rest)
  return { slot: () => ({ ...labelled.slot(), key: uid }), rest: labelled.rest }
}

/** The author's names, and whether the part has children, which name it, go to the slot. */
export function useCarouselNamed(slotProps: () => Props, rest: () => Props): Hooked {
  const labelled = useLabelled(slotProps, rest)
  return {
    slot: () => ({ ...labelled.slot(), hasChildren: rest().children !== undefined }),
    rest: labelled.rest,
  }
}

/** A TabList and the Slides' name need the author's `aria-label` and `aria-labelledby` only. */
export const useCarouselLabelled = useLabelled
