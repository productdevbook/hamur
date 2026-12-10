<script lang="ts">
  import {
    getColorPickerLabelledBy,
    getColorPickerPopupInitialFocus,
    getColorPickerPopupLabel,
  } from '@hamur/ui-dom/color-picker'
  import type { ColorPickerApi } from '@hamur/ui-dom/color-picker'
  import { useSelect } from '../internals/primitive.svelte'
  import PopoverPopup from '../popover/parts/PopoverPopup.svelte'
  import { usePopoverRootContext } from '../popover/context'
  import { useColorPickerInstance } from './colorPickerParts.svelte'
  import type { ColorPickerPopupProps } from './types'

  /**
   * The dialog that holds the editor parts, named by the Root's label. Focus moves to the Area's x
   * input when it opens, else to `ColorPicker.Input`. Renders a `<div>`.
   */
  let {
    initialFocus,
    onfocusin,
    onfocusout,
    ref = $bindable(null),
    ...rest
  }: ColorPickerPopupProps = $props()

  const instance = useColorPickerInstance()
  const labelledBy = useSelect(instance, getColorPickerLabelledBy as never)
  const store = usePopoverRootContext()
  const named = $derived(rest['aria-label'] != null || rest['aria-labelledby'] != null)
  const popupLabel = $derived.by(() => {
    void labelledBy.value
    return getColorPickerPopupLabel(instance)
  })
  const api = () => instance.api as unknown as ColorPickerApi

  const defaultInitialFocus = () =>
    getColorPickerPopupInitialFocus(instance, store.context.popupRef.current) ?? true
</script>

<PopoverPopup
  aria-label={named || popupLabel.labelledBy ? undefined : popupLabel.label}
  aria-labelledby={named ? undefined : popupLabel.labelledBy}
  {...rest}
  onfocusin={(event: FocusEvent) => {
    ;(onfocusin as ((event: FocusEvent) => void) | undefined)?.(event)
    api().focusIn()
  }}
  onfocusout={(event: FocusEvent) => {
    ;(onfocusout as ((event: FocusEvent) => void) | undefined)?.(event)
    api().focusOut(event.relatedTarget)
  }}
  initialFocus={initialFocus === undefined ? defaultInitialFocus : initialFocus}
  bind:ref
/>
