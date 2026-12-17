<script lang="ts">
  import { TimePicker as TimePickerPrimitive } from '@hamur/ui-svelte/time-picker'
  import type { TimePickerPortalProps } from '@hamur/ui-svelte/time-picker'

  let { ref = $bindable(null), ...restProps }: TimePickerPortalProps = $props()
</script>

<TimePickerPrimitive.Portal bind:ref {...restProps} />
