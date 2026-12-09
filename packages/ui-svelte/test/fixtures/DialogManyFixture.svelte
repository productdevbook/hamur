<script lang="ts">
  import { AlertDialog } from '../../src/alert-dialog'
  import { Dialog } from '../../src/dialog'

  let { count, alert = false }: { count: number; alert?: boolean } = $props()
  // svelte-ignore state_referenced_locally
  const D: any = alert ? AlertDialog : Dialog
</script>

{#each Array.from({ length: count }, (_, index) => index) as index (index)}
  <D.Root>
    <D.Trigger data-testid={`trigger-${index}`}>Open</D.Trigger>
    <D.Portal>
      <D.Popup data-testid={`popup-${index}`}>Content</D.Popup>
    </D.Portal>
  </D.Root>
{/each}
