<script lang="ts">
  import { MonthPicker as MonthPickerPrimitive, type MonthPickerRootProps } from '@hamur/ui-svelte/month-picker'

  // No shadcn item: one name per Base UI part (docs/design/log/month-year-picker.md).
  let restProps: MonthPickerRootProps = $props()
</script>

<MonthPickerPrimitive.Root {...restProps} />
