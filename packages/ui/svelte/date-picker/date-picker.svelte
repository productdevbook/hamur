<script lang="ts">
  import { DatePicker as DatePickerPrimitive, type DatePickerRootProps } from '@hamur/ui-svelte/date-picker'

  // No shadcn item: one name per Base UI part (BN-331, question 10).
  let restProps: DatePickerRootProps = $props()
</script>

<DatePickerPrimitive.Root {...restProps} />
