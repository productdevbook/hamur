<script lang="ts">
  import { getWeekPickerTriggerAttrs } from '@hamur/ui-dom/week-picker'
  import { useSelect } from '../internals/primitive.svelte'
  import PopoverTrigger from '../popover/parts/PopoverTrigger.svelte'
  import type { PopoverTriggerProps } from '../popover/types'
  import {
    selectWeekPickerModel,
    useWeekPickerInstance,
    weekPickerApi,
  } from './weekPickerParts.svelte'
  import type { WeekPickerTriggerProps } from './types'

  /**
   * A button that shows the chosen week and opens the popup. Inside a Field it is named by the
   * Field's label and its own text. Renders a `<button>`.
   */
  let {
    disabled: disabledProp,
    onfocus,
    onblur,
    ref = $bindable(null),
    ...rest
  }: WeekPickerTriggerProps = $props()

  const instance = useWeekPickerInstance()
  const model = useSelect(instance, selectWeekPickerModel)
  const field = useSelect(instance, (state: { field: unknown }) => state.field)
  const labelledBy = useSelect(instance, (state: { labelledBy: unknown }) => state.labelledBy)

  $effect.pre(() => {
    weekPickerApi(instance).setTrigger(ref)
    return () => weekPickerApi(instance).setTrigger(null)
  })

  const attrs = $derived.by(() => {
    void [model.value, field.value, labelledBy.value]
    const { disabled, ...attributes } = getWeekPickerTriggerAttrs(instance, {
      'aria-label': rest['aria-label'] as string | undefined,
      'aria-labelledby': rest['aria-labelledby'] as string | undefined,
      disabled: disabledProp,
    })
    return { disabled: disabled as boolean | undefined, attributes }
  })
</script>

<PopoverTrigger
  {...attrs.attributes}
  {...(rest as PopoverTriggerProps)}
  onfocus={(event: FocusEvent) => {
    ;(onfocus as ((event: FocusEvent) => void) | undefined)?.(event)
    weekPickerApi(instance).triggerFocus()
  }}
  onblur={(event: FocusEvent) => {
    ;(onblur as ((event: FocusEvent) => void) | undefined)?.(event)
    weekPickerApi(instance).triggerBlur(event.relatedTarget as Element | null)
  }}
  disabled={attrs.disabled}
  bind:ref
/>
