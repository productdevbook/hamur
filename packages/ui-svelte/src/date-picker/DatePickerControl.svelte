<script lang="ts">
  import { getPickerFieldProps } from '@hamur/ui-dom/picker-primitive'
  import DateFieldRootImpl from '../date-field/DateFieldRootImpl.svelte'
  import { useSelect } from '../internals/primitive.svelte'
  import { pickerApi, usePickerInstance } from './pickerParts.svelte'
  import type { DatePickerControlProps } from './types'

  /**
   * The group that holds the field and the trigger, and the element the popup is anchored to. It
   * is the field's root: it is named by the Field label, shows the Field's validity, and counts
   * the popup as inside it, so moving focus into the calendar neither touches nor validates the
   * field. Renders a `<div>`.
   */
  let { onkeydown, ref = $bindable(null), ...rest }: DatePickerControlProps = $props()

  const instance = usePickerInstance()
  const field = useSelect(instance, (state, options) =>
    getPickerFieldProps(instance, undefined, [state, options]),
  )

  $effect(() => {
    pickerApi(instance).setControl(ref)
    return () => pickerApi(instance).setControl(null)
  })
</script>

<DateFieldRootImpl
  {...rest}
  {...field.value as any}
  kind={field.value.kind as any}
  bind:ref
  onkeydown={(event: KeyboardEvent) => {
    ;(onkeydown as ((event: KeyboardEvent) => void) | undefined)?.(event)
    pickerApi(instance).controlKeyDown(event)
  }}
/>
