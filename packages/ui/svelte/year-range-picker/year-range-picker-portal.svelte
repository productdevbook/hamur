<script lang="ts">
  import { YearRangePicker as YearRangePickerPrimitive } from '@hamur/ui-svelte/year-range-picker'
  import type { YearPickerPortalProps } from '@hamur/ui-svelte/year-picker'

  let { ref = $bindable(null), ...restProps }: YearPickerPortalProps = $props()
</script>

<YearRangePickerPrimitive.Portal bind:ref {...restProps} />
