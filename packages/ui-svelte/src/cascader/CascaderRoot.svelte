<script lang="ts" generics="Value">
  import PopoverRoot from '../popover/parts/PopoverRoot.svelte'
  import Impl from './parts/CascaderRoot.svelte'
  import CascaderAfter from './CascaderAfter.svelte'
  import { cascaderApi, provideCascaderShared } from './cascaderParts.svelte'
  import type { CascaderRootProps } from './types'

  /**
   * Groups all parts of the cascader: a trigger that opens columns of a hierarchy in a popup, or
   * the columns alone, inline. Doesn't render its own HTML element, only the form inputs.
   */
  let {
    open,
    defaultOpen = false,
    onOpenChange,
    onOpenChangeComplete,
    actionsRef,
    modal = true,
    ...rest
  }: CascaderRootProps<Value> = $props()

  const shared = provideCascaderShared()

  function handleOpenChange(nextOpen: boolean, details: any) {
    const { instance } = shared
    if (instance) cascaderApi(instance).openChange(nextOpen, details, onOpenChange as never)
    else onOpenChange?.(nextOpen, details)
  }
</script>

{#snippet content(_: { payload: unknown })}<Impl {...rest as any} /><CascaderAfter
    rest={() => rest}
  />{/snippet}

<PopoverRoot
  {open}
  {defaultOpen}
  onOpenChange={handleOpenChange as any}
  {onOpenChangeComplete}
  {actionsRef}
  {modal}
  children={content}
/>
