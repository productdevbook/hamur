<script lang="ts">
  import { getPickerFieldProps } from '@hamur/ui-dom/picker-primitive'
  import DateFieldRootImpl from '../date-field/DateFieldRootImpl.svelte'
  import DateFieldInput from '../date-field/parts/DateFieldInput.svelte'
  import {
    provideDefaultLabelableContext,
    provideMutedFieldContext,
    useFieldContext,
  } from '../internals/internals.svelte'
  import { useSelect } from '../internals/primitive.svelte'
  import { usePickerInstance } from '../date-picker/pickerParts.svelte'
  import RegisterController from './RegisterController.svelte'
  import type { DateRangePickerInputProps } from './types'

  /**
   * One of the two inputs of the range: a group named "Start date" or "End date" that holds the
   * segments. An end typed before the start is not swapped: the end input is invalid and the Field
   * shows "End date is before start date". Renders a `<div>`.
   */
  let {
    type = 'start',
    children,
    ref = $bindable(null),
    ...rest
  }: DateRangePickerInputProps = $props()

  const instance = usePickerInstance()
  const real = useFieldContext()
  // The inputs take the Field's state, but register nothing: the Control does the Field's work.
  provideMutedFieldContext(real)
  provideDefaultLabelableContext()

  const start = useSelect(instance, (state, options) =>
    getPickerFieldProps(instance, 'start', [state, options]),
  )
  const end = useSelect(instance, (state, options) =>
    getPickerFieldProps(instance, 'end', [state, options]),
  )
  const field = $derived.by(() => {
    const { 'aria-label': ariaLabel, 'data-type': dataType, ...props } = type === 'end' ? end.value : start.value
    return { ariaLabel, dataType, props }
  })
  const kind = $derived(field.props.kind as any)
</script>

{#snippet content()}
  <RegisterController {type} />
  <DateFieldInput {children} />
{/snippet}

<DateFieldRootImpl
  aria-label={field.ariaLabel as string | undefined}
  data-type={field.dataType as string | undefined}
  {...rest}
  {...field.props as any}
  {kind}
  bind:ref
  children={content}
/>
