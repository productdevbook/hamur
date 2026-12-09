<script lang="ts">
  import { WeekPicker as WeekPickerPrimitive, type WeekPickerRootProps } from '@hamur/ui-svelte/week-picker'

  let restProps: WeekPickerRootProps = $props()
</script>

<WeekPickerPrimitive.Root {...restProps} />
