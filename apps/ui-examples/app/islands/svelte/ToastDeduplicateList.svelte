<!-- Part of the Toast Deduplicate example: the toasts of the provider above it. -->
<script lang="ts">
  import { Toast, useToastManager } from '@hamur/ui-svelte/toast'

  const toastManager = useToastManager()

  // New toasts start with `updateKey: 0`, so the first add skips the replay pulse.
  const classOf = (updateKey: number | undefined) =>
    updateKey ? `toast-stack ${updateKey % 2 === 0 ? 'pulse-even' : 'pulse-odd'}` : 'toast-stack'
</script>

{#each toastManager.toasts as toast (toast.id)}
  <Toast.Root {toast} class={classOf(toast.updateKey)}>
    <Toast.Content class="toast-stack-content">
      <div class="toast-stack-text">
        <Toast.Title class="toast-stack-title" />
        <Toast.Description class="toast-stack-description" />
      </div>
      <Toast.Close class="toast-stack-button">Dismiss</Toast.Close>
    </Toast.Content>
  </Toast.Root>
{/each}
