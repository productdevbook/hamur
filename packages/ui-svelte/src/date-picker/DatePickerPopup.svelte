<script lang="ts">
  import { getPickerPopupProps } from '@hamur/ui-dom/picker-primitive'
  import { useSelect } from '../internals/primitive.svelte'
  import PopoverPopup from '../popover/parts/PopoverPopup.svelte'
  import type { PopoverPopupProps } from '../popover/types'
  import { pickerApi, selectPickerModel, usePickerInstance } from './pickerParts.svelte'
  import type { DatePickerPopupProps } from './types'

  /**
   * The dialog that holds the calendar and the presets. It is named "Choose date" unless you name
   * it. Focus moves to the highlighted day when it opens, and returns to the trigger (or to the
   * segment Alt+Down was pressed on) when it closes. Renders a `<div>`.
   */
  let {
    initialFocus,
    finalFocus,
    onkeydown,
    ref = $bindable(null),
    ...rest
  }: DatePickerPopupProps = $props()

  const instance = usePickerInstance()
  const model = useSelect(instance, selectPickerModel)

  const popupProps = $derived.by(() => {
    void model.value
    return getPickerPopupProps(instance, {
      'aria-label': rest['aria-label'] as string | undefined,
      'aria-labelledby': rest['aria-labelledby'] as string | undefined,
      initialFocus,
      finalFocus,
    })
  })
</script>

<PopoverPopup
  aria-label={popupProps['aria-label']}
  {...rest}
  initialFocus={popupProps.initialFocus as PopoverPopupProps['initialFocus']}
  finalFocus={popupProps.finalFocus as PopoverPopupProps['finalFocus']}
  onkeydown={(event: KeyboardEvent) => {
    ;(onkeydown as ((event: KeyboardEvent) => void) | undefined)?.(event)
    pickerApi(instance).popupKeyDown(event)
  }}
  bind:ref
/>
