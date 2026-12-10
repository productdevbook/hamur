<script lang="ts">
  import { DateRangePicker as DateRangePickerPrimitive } from '@hamur/ui-svelte/date-range-picker'
  import type { DatePickerPortalProps } from '@hamur/ui-svelte/date-picker'

  let { ref = $bindable(null), ...restProps }: DatePickerPortalProps = $props()
</script>

<DateRangePickerPrimitive.Portal bind:ref {...restProps} />
