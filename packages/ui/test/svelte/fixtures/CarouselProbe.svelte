<script lang="ts">
  import { useCarousel } from '../../../svelte/carousel'

  let { onContext }: { onContext: (context: ReturnType<typeof useCarousel>) => void } = $props()

  // svelte-ignore state_referenced_locally
  onContext(useCarousel())
</script>
