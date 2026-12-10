<script lang="ts">
  import { Radio } from '../../src/radio'

  let { ...props }: { [key: string]: unknown } = $props()
</script>

<!-- A radio outside a group is checked only when its value is the empty string. -->
<Radio.Root value="" data-testid="alone" {...props}>
  <Radio.Indicator data-testid="alone-indicator" />
</Radio.Root>
<Radio.Root value="x" data-testid="other" />
