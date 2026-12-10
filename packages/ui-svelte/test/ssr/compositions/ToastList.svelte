<script lang="ts">
  import { Toast, useToastManager } from '../../../src/toast'

  const manager = useToastManager()
</script>

{#each manager.toasts as toast (toast.id)}
  <Toast.Root {toast}>
    <Toast.Content>
      <Toast.Title />
      <Toast.Description />
      <Toast.Close aria-label="Close">x</Toast.Close>
    </Toast.Content>
  </Toast.Root>
{/each}
