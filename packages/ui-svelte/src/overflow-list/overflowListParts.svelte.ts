import { setContext, untrack } from 'svelte'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import type { OverflowListApi } from '@hamur/ui-dom/overflow-list'
import { attachRootAfterParts } from '../internals/lateRoot.svelte'
import { useSelect } from '../internals/primitive.svelte'

type Props = Record<string | symbol, any>
type Hooked = { slot: () => Props; rest: () => Props }

export const alwaysVisibleKey = Symbol('OverflowListIndicator')

/** After every commit of the Root, Items reordered or a measured option changed measure again. */
export function useOverflowListRoot(
  instance: AnyInstance,
  _uid: string,
  options: () => Props,
  restProps: () => Props,
) {
  const snapshot = useSelect(instance, (state) => state.snapshot)
  attachRootAfterParts(instance)
  $effect(() => {
    void options()
    void snapshot.value
    untrack(() => (instance.api as unknown as OverflowListApi).afterRender())
  })
  return restProps
}

/** An Item is one entry of the controller, kept for the part's life. */
export function useOverflowListItem(
  slotProps: () => Props,
  rest: () => Props,
  _uid: string,
): Hooked {
  const key = {}
  return { slot: () => ({ ...slotProps(), key }), rest }
}

/** The Indicator's content reads `alwaysVisible` for the state it gives its snippet. */
export function useOverflowListIndicator(slotProps: () => Props, rest: () => Props): Hooked {
  setContext(alwaysVisibleKey, () => slotProps().alwaysVisible)
  return { slot: slotProps, rest }
}
