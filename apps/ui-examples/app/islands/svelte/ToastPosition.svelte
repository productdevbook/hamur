<script lang="ts">
  import { Toast, createToastManager } from '@hamur/ui-svelte/toast'
  // The list reads the provider's toasts, so it is a component inside it.
  import ToastPositionList from './_ToastPositionList.svelte'

  const toastManager = createToastManager()
  let count = 0

  function createToast() {
    count += 1
    toastManager.add({
      title: `Toast ${count} created`,
      description: 'This is a toast notification.',
    })
  }
</script>

<Toast.Provider {toastManager}>
  <button type="button" class="button" onclick={createToast}>Create toast</button>
  <Toast.Portal>
    <Toast.Viewport class="toast-stack-viewport top">
      <ToastPositionList />
    </Toast.Viewport>
  </Toast.Portal>
</Toast.Provider>
