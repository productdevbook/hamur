<script lang="ts">
  import { MonthRangePicker as MonthRangePickerPrimitive } from '@hamur/ui-svelte/month-range-picker'
  import type { MonthPickerPortalProps } from '@hamur/ui-svelte/month-picker'

  let { ref = $bindable(null), ...restProps }: MonthPickerPortalProps = $props()
</script>

<MonthRangePickerPrimitive.Portal bind:ref {...restProps} />
