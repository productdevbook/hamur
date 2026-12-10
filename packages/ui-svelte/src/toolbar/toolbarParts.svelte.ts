import { untrack } from 'svelte'
import { createSubscriber } from 'svelte/reactivity'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { rovingCompositeList, rovingCompositeRoot } from '@hamur/ui-dom/roving-focus'
import type { ToolbarApi } from '@hamur/ui-dom/toolbar'
import {
  provideCompositeListContext,
  provideCompositeRootContext,
} from '../internals/composite.svelte'
import { useDirection } from '../internals/direction.svelte'
import { useSelect } from '../internals/primitive.svelte'
import {
  provideToolbarContext,
  setToolbarGroupContext,
  useToolbarGroupContext,
  useToolbarRootContext,
} from './context'

type Props = Record<string | symbol, any>
type Hooked = { slot: () => Props; rest: () => Props }

/** The direction, and the contexts the components inside a Toolbar read. */
export function useToolbarRoot(
  instance: AnyInstance,
  _uid: string,
  _options: () => Props,
  restProps: () => Props,
) {
  const api = instance.api as ToolbarApi
  const direction = useDirection()
  const write = () => {
    const rtl = direction.value === 'rtl'
    untrack(() => api.setRtl(rtl))
  }
  write()
  $effect.pre(write)
  const disabled = useSelect(instance, (_, options) => Boolean(options.disabled))
  const orientation = useSelect(instance, (_, options) => options.orientation)
  provideToolbarContext({
    get disabled() {
      return disabled.value
    },
    get orientation() {
      return orientation.value
    },
  })
  const { roving } = api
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

/** A group's disabled state reaches its items. */
export function useToolbarGroup(slotProps: () => Props, rest: () => Props): Hooked {
  const root = useToolbarRootContext()
  const disabled = $derived(root.disabled || Boolean(slotProps().disabled))
  setToolbarGroupContext({
    get disabled() {
      return disabled
    },
  })
  return { slot: slotProps, rest }
}

/** An item part: its key and its Toolbar.Group's disabled state are the renderer's. */
export function useToolbarItem(slotProps: () => Props, rest: () => Props, uid: string): Hooked {
  const group = useToolbarGroupContext()
  return { slot: () => ({ ...slotProps(), key: uid, groupDisabled: group?.disabled }), rest }
}

/** A button's `render` element gets `disabled`, so the component it renders derives its own. */
export function useToolbarButton(slotProps: () => Props, rest: () => Props, uid: string): Hooked {
  const root = useToolbarRootContext()
  const group = useToolbarGroupContext()
  const item = useToolbarItem(slotProps, rest, uid)
  return {
    slot: item.slot,
    rest: () => {
      const own = rest()
      const disabled = root.disabled || group?.disabled || slotProps().disabled
      return own.render && disabled ? { ...own, disabled: true } : own
    },
  }
}
