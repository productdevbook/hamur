<!-- Part of the Toast example: the toasts of the provider above it. -->
<script lang="ts">
  import { Toast, useToastManager } from '@hamur/ui-svelte/toast'

  const toastManager = useToastManager()
</script>

{#each toastManager.toasts as toast (toast.id)}
  <Toast.Root {toast} class="toast">
    <Toast.Content class="toast-content">
      <Toast.Title class="toast-title" />
      <Toast.Description class="muted" />
      <Toast.Close class="toast-close" aria-label="Dismiss">Dismiss</Toast.Close>
    </Toast.Content>
  </Toast.Root>
{/each}
