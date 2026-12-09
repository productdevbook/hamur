<script lang="ts">
  import { DatePicker as DatePickerPrimitive } from '@hamur/ui-svelte/date-picker'
  import type { DatePickerPortalProps } from '@hamur/ui-svelte/date-picker'

  let { ref = $bindable(null), ...restProps }: DatePickerPortalProps = $props()
</script>

<DatePickerPrimitive.Portal bind:ref {...restProps} />
