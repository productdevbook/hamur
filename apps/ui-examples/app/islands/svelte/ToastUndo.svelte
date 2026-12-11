<script lang="ts">
  import { Toast, createToastManager } from '@hamur/ui-svelte/toast'
  // The list reads the provider's toasts, so it is a component inside it.
  import ToastUndoList from './_ToastUndoList.svelte'

  const toastManager = createToastManager()

  function action() {
    const id = toastManager.add({
      title: 'Action performed',
      description: 'You can undo this action.',
      type: 'success',
      timeout: 10000,
      actionProps: {
        children: 'Undo',
        onClick() {
          toastManager.close(id)
          toastManager.add({
            title: 'Action undone',
          })
        },
      },
    })
  }
</script>

<Toast.Provider {toastManager}>
  <button type="button" class="button" onclick={action}>Perform action</button>
  <Toast.Portal>
    <Toast.Viewport class="toast-stack-viewport">
      <ToastUndoList />
    </Toast.Viewport>
  </Toast.Portal>
</Toast.Provider>
