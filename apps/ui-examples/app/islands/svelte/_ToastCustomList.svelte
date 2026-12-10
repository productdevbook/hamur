<!-- Part of the Toast Custom example: the toasts of the provider above it. -->
<script lang="ts" module>
  export interface CustomToastData {
    userId: string
  }
</script>

<script lang="ts">
  import { Toast, useToastManager } from '@hamur/ui-svelte/toast'

  const toastManager = useToastManager<CustomToastData>()
</script>

{#each toastManager.toasts as toast (toast.id)}
  <Toast.Root {toast} class="toast-stack">
    <Toast.Content class="toast-stack-content">
      <div class="toast-stack-text">
        <Toast.Title class="toast-stack-title">{toast.title}</Toast.Title>
        {#if toast.data?.userId !== undefined}
          <Toast.Description class="toast-stack-description">
            data.userId is {toast.data.userId}
          </Toast.Description>
        {:else}
          <Toast.Description class="toast-stack-description" />
        {/if}
      </div>
      <Toast.Close class="toast-stack-button">Dismiss</Toast.Close>
    </Toast.Content>
  </Toast.Root>
{/each}
