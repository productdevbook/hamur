import { untrack } from 'svelte'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import type { ToggleGroupApi } from '@hamur/ui-core/toggle-group'
import type { RovingFocusRootApi } from '@hamur/ui-dom/roving-focus'
import { useDirection } from '../internals/direction.svelte'
import { useInstance } from '../internals/primitive.svelte'
import { useToolbarGroupContext, useToolbarRootContext } from '../toolbar/context'

/** The group's Toolbar, Toolbar.Group and direction reach the instance before it renders. */
export function useToggleGroup(
  instance: AnyInstance,
  _uid: string,
  _options: () => Record<string, any>,
  restProps: () => Record<string | symbol, any>,
) {
  const toolbar = useToolbarRootContext(true)
  const toolbarGroup = useToolbarGroupContext()
  const roving = (useInstance('toolbar')?.api as RovingFocusRootApi | undefined)?.roving
  const direction = useDirection()
  const api = instance.api as ToggleGroupApi & RovingFocusRootApi
  const write = () => {
    const disabled = Boolean(toolbar?.disabled || toolbarGroup?.disabled)
    const rtl = direction.value === 'rtl'
    untrack(() => {
      api.setToolbar(toolbar !== undefined, disabled, roving)
      api.setRtl(rtl)
    })
  }
  write()
  $effect.pre(write)
  return restProps
}
