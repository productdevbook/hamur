<script lang="ts">
  import { WeekPicker as WeekPickerPrimitive, type WeekPickerPortalProps } from '@hamur/ui-svelte/week-picker'

  let { ref = $bindable(null), ...restProps }: WeekPickerPortalProps = $props()
</script>

<WeekPickerPrimitive.Portal bind:ref {...restProps} />
