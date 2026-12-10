<script lang="ts">
  import { Toast, createToastManager } from '@hamur/ui-svelte/toast'
  // The list reads the provider's toasts, so it is a component inside it.
  import ToastCustomList, { type CustomToastData } from './_ToastCustomList.svelte'

  const toastManager = createToastManager()

  function action() {
    const data: CustomToastData = {
      userId: '123',
    }

    toastManager.add({
      title: 'Toast with custom data',
      data,
    })
  }
</script>

<Toast.Provider {toastManager}>
  <button type="button" class="button" onclick={action}>Create custom toast</button>
  <Toast.Portal>
    <Toast.Viewport class="toast-stack-viewport">
      <ToastCustomList />
    </Toast.Viewport>
  </Toast.Portal>
</Toast.Provider>
