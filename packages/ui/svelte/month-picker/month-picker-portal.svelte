<script lang="ts">
  import { MonthPicker as MonthPickerPrimitive } from '@hamur/ui-svelte/month-picker'
  import type { MonthPickerPortalProps } from '@hamur/ui-svelte/month-picker'

  let { ref = $bindable(null), ...restProps }: MonthPickerPortalProps = $props()
</script>

<MonthPickerPrimitive.Portal bind:ref {...restProps} />
