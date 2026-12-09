<script lang="ts">
  import { Checkbox } from '../../src/checkbox'

  let {
    indicatorProps = {},
    ...props
  }: { indicatorProps?: Record<string, unknown>; [key: string]: unknown } = $props()
</script>

<Checkbox.Root data-testid="root" {...props}>
  <Checkbox.Indicator data-testid="indicator" {...indicatorProps} />
</Checkbox.Root>
