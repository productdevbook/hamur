<script lang="ts">
  import { Toast, createToastManager } from '@hamur/ui-svelte/toast'
  // The list reads the provider's toasts, so it is a component inside it.
  import ToastDeduplicateList from './_ToastDeduplicateList.svelte'

  const toastManager = createToastManager()

  function createToast() {
    toastManager.add({
      id: 'save-status',
      title: 'Draft saved',
      description: 'Click again while it is visible to replay the pulse.',
    })
  }
</script>

<Toast.Provider {toastManager}>
  <button type="button" class="button" onclick={createToast}>Save draft</button>
  <Toast.Portal>
    <Toast.Viewport class="toast-stack-viewport">
      <ToastDeduplicateList />
    </Toast.Viewport>
  </Toast.Portal>
</Toast.Provider>
