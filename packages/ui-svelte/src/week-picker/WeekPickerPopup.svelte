<script lang="ts">
  import { getWeekPickerPopupAttrs } from '@hamur/ui-dom/week-picker'
  import { useSelect } from '../internals/primitive.svelte'
  import PopoverPopup from '../popover/parts/PopoverPopup.svelte'
  import type { PopoverPopupProps } from '../popover/types'
  import {
    selectWeekPickerModel,
    useWeekPickerInstance,
    weekPickerApi,
  } from './weekPickerParts.svelte'
  import type { WeekPickerPopupProps } from './types'

  /**
   * The dialog that holds the week calendar, named "Choose week" unless you name it. Focus moves
   * to the calendar's tab stop week when it opens and returns to the trigger when it closes.
   * Renders a `<div>`.
   */
  let {
    initialFocus,
    finalFocus,
    onfocusout,
    ref = $bindable(null),
    ...rest
  }: WeekPickerPopupProps = $props()

  const instance = useWeekPickerInstance()
  const model = useSelect(instance, selectWeekPickerModel)

  const attrs = $derived.by(() => {
    void model.value
    return getWeekPickerPopupAttrs(instance, {
      'aria-label': rest['aria-label'] as string | undefined,
      'aria-labelledby': rest['aria-labelledby'] as string | undefined,
      initialFocus,
      finalFocus,
    })
  })
</script>

<PopoverPopup
  aria-label={attrs['aria-label'] as string | undefined}
  {...rest}
  initialFocus={attrs.initialFocus as PopoverPopupProps['initialFocus']}
  finalFocus={attrs.finalFocus as PopoverPopupProps['finalFocus']}
  onfocusout={(event: FocusEvent) => {
    ;(onfocusout as ((event: FocusEvent) => void) | undefined)?.(event)
    weekPickerApi(instance).popupBlur(
      event.currentTarget as Element,
      event.relatedTarget as Element | null,
    )
  }}
  bind:ref
/>
