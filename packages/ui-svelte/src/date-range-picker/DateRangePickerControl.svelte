<script lang="ts">
  import Part from '../internals/Part.svelte'
  import { useFieldContext } from '../internals/internals.svelte'
  import { usePart } from '../internals/primitive.svelte'
  import { usePickerInstance } from '../date-picker/pickerParts.svelte'
  import type { DateRangePickerControlProps } from './types'

  /**
   * The group that holds the two inputs, the separator and the trigger, and the element the popup
   * is anchored to. It does the Field's work for the range: it registers the value, marks the Field
   * filled and dirty, validates on blur, and counts the popup as inside, so moving focus into the
   * calendar neither touches nor validates the field. Renders a `<div>`.
   */
  let { ref = $bindable(null), ...rest }: DateRangePickerControlProps = $props()

  const instance = usePickerInstance()
  const { validation } = useFieldContext()
  const part = usePart(
    'date-range-picker',
    'control',
    () => ({ id: rest.id, 'aria-label': rest['aria-label'] }),
    () => rest,
    { ref: (node) => (ref = node as typeof ref) },
  )
  // The input the Field validates: the range's form value, and an end typed before the start.
  const validity = usePart(
    'date-range-picker',
    'hiddenInput',
    () => ({}),
    () => ({}),
    {
      presence: false,
      ref: (node) => {
        validation.inputRef.current = node as HTMLInputElement | null
      },
    },
  )
</script>

<Part {part} tag="div" /><Part part={validity} tag="input" />
