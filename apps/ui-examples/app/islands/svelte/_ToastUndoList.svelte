<!-- Part of the Toast Undo example: the toasts of the provider above it. -->
<script lang="ts">
  import { Toast, useToastManager } from '@hamur/ui-svelte/toast'

  const toastManager = useToastManager()
</script>

{#each toastManager.toasts as toast (toast.id)}
  <Toast.Root {toast} class="toast-stack">
    <Toast.Content class="toast-stack-content">
      <div class="toast-stack-text with-action">
        <div class="toast-stack-message">
          <Toast.Title class="toast-stack-title" />
          <Toast.Description class="toast-stack-description" />
        </div>
        <Toast.Action class="toast-stack-button" />
      </div>
    </Toast.Content>
  </Toast.Root>
{/each}
