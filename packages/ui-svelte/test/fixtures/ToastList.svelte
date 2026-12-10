<script lang="ts">
  import { Toast, useToastManager } from '../../src/toast'

  let { onReady }: { onReady?: (manager: ReturnType<typeof useToastManager>) => void } = $props()

  const manager = useToastManager()
  // svelte-ignore state_referenced_locally
  onReady?.(manager)
</script>

{#each manager.toasts as toast (toast.id)}
  <Toast.Root {toast} data-testid={`toast-${toast.id}`}>
    <Toast.Content>
      <Toast.Title data-testid={`title-${toast.id}`} />
      <Toast.Description data-testid={`description-${toast.id}`} />
      <Toast.Action data-testid={`action-${toast.id}`} />
      <Toast.Close data-testid={`close-${toast.id}`} aria-label="close" />
    </Toast.Content>
  </Toast.Root>
{/each}
