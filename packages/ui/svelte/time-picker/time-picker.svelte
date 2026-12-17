<script lang="ts">
  import { TimePicker as TimePickerPrimitive, type TimePickerRootProps } from '@hamur/ui-svelte/time-picker'

  // No shadcn item: one name per Base UI part (BN-331, question 10).
  let restProps: TimePickerRootProps = $props()
</script>

<TimePickerPrimitive.Root {...restProps} />
