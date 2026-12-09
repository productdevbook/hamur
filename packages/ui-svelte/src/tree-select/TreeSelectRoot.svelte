<script lang="ts" generics="Value">
  import PopoverRoot from '../popover/parts/PopoverRoot.svelte'
  import Impl from './parts/TreeSelectRoot.svelte'
  import TreeSelectAfter from './TreeSelectAfter.svelte'
  import { provideTreeSelectShared, treeSelectApi } from './treeSelectParts.svelte'
  import type { TreeSelectRootProps } from './types'

  /**
   * Groups all parts of the tree select: a trigger that opens a tree in a popup.
   * Doesn't render its own HTML element, only the form inputs.
   */
  let {
    open,
    defaultOpen = false,
    onOpenChange,
    onOpenChangeComplete,
    actionsRef,
    modal = true,
    ...rest
  }: TreeSelectRootProps<Value> = $props()

  const shared = provideTreeSelectShared()

  function handleOpenChange(nextOpen: boolean, details: any) {
    const { instance } = shared
    if (instance) treeSelectApi(instance).openChange(nextOpen, details, onOpenChange as never)
    else onOpenChange?.(nextOpen, details)
  }
</script>

{#snippet content(_: { payload: unknown })}<Impl {...rest as any} /><TreeSelectAfter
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
