<script lang="ts">
  import { useDirection } from '../../src/direction-provider'

  let { testid }: { testid: string } = $props()

  const direction = useDirection()
</script>

<span data-testid={testid}>{direction.value}</span>
