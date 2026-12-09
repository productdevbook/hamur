<script lang="ts">
  import { YearPicker as YearPickerPrimitive } from '@hamur/ui-svelte/year-picker'
  import type { YearPickerPortalProps } from '@hamur/ui-svelte/year-picker'

  let { ref = $bindable(null), ...restProps }: YearPickerPortalProps = $props()
</script>

<YearPickerPrimitive.Portal bind:ref {...restProps} />
