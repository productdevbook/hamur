import { getContext, setContext, untrack } from 'svelte'
import { createSubscriber } from 'svelte/reactivity'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { rovingCompositeList, rovingCompositeRoot } from '@hamur/ui-dom/roving-focus'
import type { RovingFocusRootApi } from '@hamur/ui-dom/roving-focus'
import type { TabsApi } from '@hamur/ui-dom/tabs'
import {
  provideCompositeListContext,
  provideCompositeRootContext,
} from '../internals/composite.svelte'
import { useDirection } from '../internals/direction.svelte'
import { useInstance } from '../internals/primitive.svelte'

type Props = Record<string | symbol, any>
type Hooked = { slot: () => Props; rest: () => Props }

const listKey = Symbol('TabsList')

/** The direction reaches the instance before it renders. */
export function useTabsRoot(
  instance: AnyInstance,
  _uid: string,
  _options: () => Props,
  restProps: () => Props,
) {
  const { setRtl } = instance.api as unknown as RovingFocusRootApi
  const direction = useDirection()
  const write = () => {
    const rtl = direction.value === 'rtl'
    untrack(() => setRtl(rtl))
  }
  write()
  $effect.pre(write)
  const { roving } = instance.api as unknown as TabsApi
  const subscribe = createSubscriber((update) => roving.subscribe(update))
  provideCompositeRootContext({
    ...rovingCompositeRoot(roving, 0),
    get highlightedIndex() {
      subscribe()
      return roving.highlightedIndex
    },
  } as never)
  provideCompositeListContext(rovingCompositeList(roving))
  return restProps
}

/** A Tab and the Indicator need a List around them; the Root's own error comes first. */
export function requireTabsList() {
  if (useInstance('tabs') && !getContext(listKey)) {
    throw new Error(
      'Base UI: TabsListContext is missing. TabsList parts must be placed within <Tabs.List>.',
    )
  }
}

export function useTabsList(slotProps: () => Props, rest: () => Props): Hooked {
  setContext(listKey, true)
  return { slot: slotProps, rest }
}

/** A tab's or a panel's key and id: the element's id is the author's, else one from the part. */
function useKeyed(slotProps: () => Props, rest: () => Props, uid: string): Hooked {
  const id = $derived(rest().id ?? `base-ui-${uid}`)
  return {
    slot: () => ({ ...slotProps(), key: uid, id }),
    rest: () => ({ ...rest(), id }),
  }
}

export function useTabsTab(slotProps: () => Props, rest: () => Props, uid: string): Hooked {
  requireTabsList()
  return useKeyed(slotProps, rest, uid)
}

export const useTabsPanel = useKeyed
