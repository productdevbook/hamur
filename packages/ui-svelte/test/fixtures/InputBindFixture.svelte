<script lang="ts">
  import { Input } from '../../src/input'

  let { value = $bindable('start'), ...rest }: { value?: string; [key: string]: unknown } = $props()
</script>

<Input bind:value {...rest} />
<output>{value}</output>
