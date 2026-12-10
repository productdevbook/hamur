<script lang="ts">
  import { Toast, useToastManager } from '../../src/toast'

  const manager = useToastManager()
</script>

{#each manager.toasts as toast (toast.id)}
  <Toast.Positioner {toast} data-testid={`positioner-${toast.id}`}>
    <Toast.Root {toast} data-testid={`toast-${toast.id}`}>
      <Toast.Title />
    </Toast.Root>
  </Toast.Positioner>
{/each}
