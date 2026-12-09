<script lang="ts">
  import { untrack } from 'svelte'
  import {
    segmentFieldController,
    useSegmentFieldInstance,
  } from '../date-field/segmentFieldParts.svelte'
  import { pickerApi, usePickerInstance } from '../date-picker/pickerParts.svelte'

  /** Hands the input's controller to the picker, which Clear clears. */
  let { type }: { type: 'start' | 'end' } = $props()

  const field = useSegmentFieldInstance()
  const picker = usePickerInstance()

  $effect(() => {
    const which = type
    const controller = untrack(() => segmentFieldController(field))
    return pickerApi(picker).registerInput(which, controller)
  })
</script>
