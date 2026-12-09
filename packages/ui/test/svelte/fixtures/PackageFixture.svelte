<script lang="ts">
  import { Button } from '@hamur/ui-svelte/button'

  let { className }: { className: string } = $props()
</script>

<Button data-slot="button" class={className} disabled>Save</Button>
