<script lang="ts">
  import { getColorPickerModelOf } from '@hamur/ui-dom/color-picker'
  import type { ColorPickerApi } from '@hamur/ui-dom/color-picker'
  import PopoverRoot from '../popover/parts/PopoverRoot.svelte'
  import ColorPickerRootImpl from './parts/ColorPickerRoot.svelte'
  import { provideColorPickerShared } from './colorPickerParts.svelte'
  import type { ColorPickerRootOpenChangeEventDetails, ColorPickerRootProps } from './types'

  /**
   * Groups all parts of the color picker and holds the color. With a `Trigger` the editor parts
   * live in a popup; without one they render inline. Renders a `<div>` and a hidden `<input>`
   * beside it.
   */
  let {
    open,
    defaultOpen = false,
    onOpenChange,
    onOpenChangeComplete,
    actionsRef,
    modal = false,
    ref = $bindable(null),
    ...rest
  }: ColorPickerRootProps & { ref?: HTMLDivElement | null | undefined } = $props()

  const shared = provideColorPickerShared()

  function handleOpenChange(nextOpen: boolean, details: ColorPickerRootOpenChangeEventDetails) {
    const instance = shared.instance
    if (instance) {
      const { disabled } = getColorPickerModelOf(instance.state as never, instance.options as never)
      if (nextOpen && disabled) {
        details.cancel()
        return
      }
      if (!nextOpen) (instance.api as unknown as ColorPickerApi).flushInputs(details.event)
    }
    onOpenChange?.(nextOpen, details)
  }
</script>

{#snippet content(_: { payload: unknown })}
  <ColorPickerRootImpl {...rest} bind:ref />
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
