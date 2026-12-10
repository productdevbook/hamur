<script lang="ts">
  import { YearPicker as YearPickerPrimitive, type YearPickerRootProps } from '@hamur/ui-svelte/year-picker'

  // No shadcn item: one name per Base UI part (docs/design/log/month-year-picker.md).
  let restProps: YearPickerRootProps = $props()
</script>

<YearPickerPrimitive.Root {...restProps} />
