<!-- Part of the Toast Anchored example: the toasts of the provider above it. -->
<script lang="ts">
  import { Toast, useToastManager } from '@hamur/ui-svelte/toast'

  const toastManager = useToastManager()
</script>

<Toast.Portal>
  <Toast.Viewport class="toast-anchored-viewport">
    {#each toastManager.toasts as toast (toast.id)}
      <Toast.Positioner {toast} class="toast-anchored-positioner">
        <Toast.Root {toast} class="toast-anchored">
          <Toast.Content>
            <Toast.Description />
          </Toast.Content>
        </Toast.Root>
      </Toast.Positioner>
    {/each}
  </Toast.Viewport>
</Toast.Portal>
