<!-- Part of the Toast Position example: the toasts of the provider above it. -->
<script lang="ts">
  import { Toast, useToastManager } from '@hamur/ui-svelte/toast'

  const toastManager = useToastManager()
</script>

{#each toastManager.toasts as toast (toast.id)}
  <Toast.Root {toast} swipeDirection="up" class="toast-stack top">
    <Toast.Content class="toast-stack-content">
      <div class="toast-stack-text">
        <Toast.Title class="toast-stack-title" />
        <Toast.Description class="toast-stack-description" />
      </div>
      <Toast.Close class="toast-stack-button">Dismiss</Toast.Close>
    </Toast.Content>
  </Toast.Root>
{/each}
