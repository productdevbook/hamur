<script lang="ts">
  import PopoverRoot from '../popover/parts/PopoverRoot.svelte'
  import Impl from './parts/WeekPickerRoot.svelte'
  import WeekPickerAfter from './WeekPickerAfter.svelte'
  import { provideWeekPickerShared, weekPickerApi } from './weekPickerParts.svelte'
  import type { WeekPickerRootProps } from './types'

  /**
   * Groups all parts of a button that shows the chosen week and opens a week calendar in a popup.
   * It renders no element of its own, only the hidden input. The value is the week's first day as
   * an ISO 8601 string such as `'2026-11-08'`.
   */
  let {
    open,
    defaultOpen = false,
    onOpenChange,
    onOpenChangeComplete,
    actionsRef,
    modal = false,
    children,
    ...rest
  }: WeekPickerRootProps = $props()

  const shared = provideWeekPickerShared()

  function handleOpenChange(nextOpen: boolean, details: any) {
    const { instance } = shared
    if (instance) weekPickerApi(instance).openChange(nextOpen, details, onOpenChange)
    else onOpenChange?.(nextOpen, details)
  }
</script>

{#snippet inner()}{@render children?.()}<WeekPickerAfter inputRef={rest.inputRef} />{/snippet}

{#snippet content(_: { payload: unknown })}
  <Impl {...rest} children={inner} />
{/snippet}

<PopoverRoot
  {open}
  {defaultOpen}
  onOpenChange={handleOpenChange as any}
  {onOpenChangeComplete}
  {actionsRef}
  {modal}
  children={content}
/>
