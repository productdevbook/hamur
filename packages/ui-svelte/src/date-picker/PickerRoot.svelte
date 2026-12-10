<script lang="ts">
  import type { Component } from 'svelte'
  import PopoverRoot from '../popover/parts/PopoverRoot.svelte'
  import { pickerApi, providePickerShared } from './pickerParts.svelte'

  /**
   * The Root of the six pickers: the Popover's Root around the generated Root of the picker's
   * primitive, which owns the open state. The Popover's handlers run the picker's first.
   */
  let {
    Impl,
    open,
    defaultOpen,
    onOpenChange,
    onOpenChangeComplete,
    actionsRef,
    modal = false,
    ...rest
  }: { Impl: Component<any>; [prop: string]: any } = $props()

  const shared = providePickerShared()

  function handleOpenChange(nextOpen: boolean, details: any) {
    const { instance } = shared
    if (instance) pickerApi(instance).openChange(nextOpen, details, onOpenChange)
    else onOpenChange?.(nextOpen, details)
  }

  function handleOpenChangeComplete(nextOpen: boolean) {
    const { instance } = shared
    if (instance) pickerApi(instance).openChangeComplete(nextOpen, onOpenChangeComplete)
    else onOpenChangeComplete?.(nextOpen)
  }
</script>

{#snippet content(_: { payload: unknown })}
  <Impl {...rest} />
{/snippet}

<PopoverRoot
  {open}
  {defaultOpen}
  onOpenChange={handleOpenChange as any}
  onOpenChangeComplete={handleOpenChangeComplete}
  {actionsRef}
  {modal}
  children={content}
/>
