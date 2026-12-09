<script lang="ts">
  import { getPickerTriggerProps } from '@hamur/ui-dom/picker-primitive'
  import { useSelect } from '../internals/primitive.svelte'
  import PopoverTrigger from '../popover/parts/PopoverTrigger.svelte'
  import type { PopoverTriggerProps } from '../popover/types'
  import { pickerApi, selectPickerModel, usePickerInstance } from './pickerParts.svelte'
  import type { DatePickerTriggerProps } from './types'

  /**
   * A button that opens the popup. It is named "Choose date", or "Change date, Saturday, November
   * 7, 2026" once a date is chosen. It sits inside the control. Renders a `<button>`.
   */
  let { disabled: disabledProp, ref = $bindable(null), ...rest }: DatePickerTriggerProps = $props()

  const instance = usePickerInstance()
  const model = useSelect(instance, selectPickerModel)

  $effect.pre(() => {
    pickerApi(instance).setTrigger(ref)
    return () => pickerApi(instance).setTrigger(null)
  })

  const triggerProps = $derived.by(() => {
    void model.value
    return getPickerTriggerProps(instance, disabledProp)
  })
</script>

<PopoverTrigger
  {...triggerProps}
  {...(rest as PopoverTriggerProps)}
  disabled={triggerProps.disabled}
  bind:ref
/>
