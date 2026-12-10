import { guessCompositeIndex } from '@hamur/ui-dom/composite'
import type { CompositeApi } from '@hamur/ui-dom/composite'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { useDirection } from '../internals/direction.svelte'
import { handleKeysAtRoot } from '../internals/elementProps.svelte'
import { useInstance } from '../internals/primitive.svelte'

type Props = Record<string | symbol, any>

/** The roving focus follows the text direction. */
export function useCompositeRoot(
  instance: AnyInstance,
  _uid: string,
  _options: () => Props,
  restProps: () => Props,
) {
  handleKeysAtRoot(instance)
  const direction = useDirection()
  const { setRtl } = instance.api as unknown as CompositeApi
  $effect.pre(() => setRtl(direction.value === 'rtl'))
  return restProps
}

/** An Item: keyed for the roving focus, and guessing its index from its render order until the first map. */
export function useCompositeItem(slotProps: () => Props, restProps: () => Props, uid: string) {
  const instance = useInstance('composite')
  if (!instance) {
    throw new Error(
      'Base UI: CompositeRootContext is missing. Composite parts must be placed within <Composite.Root>.',
    )
  }
  return {
    slot: () => {
      const own = slotProps()
      return {
        ...own,
        key: uid,
        guess: own.index === undefined ? guessCompositeIndex(instance, uid) : undefined,
      }
    },
    rest: () => {
      const { tabindex: _tabindex, tabIndex: _tabIndex, ...rest } = restProps()
      return rest
    },
  }
}
