<script lang="ts">
  import { Toast, createToastManager } from '@hamur/ui-svelte/toast'
  import { play } from './_play'
  // The list reads the provider's toasts, so it is a component inside it (ToastList.svelte).
  import ToastList from './_ToastList.svelte'

  const toastManager = createToastManager()
  let count = 0
  const add = () => {
    count += 1
    toastManager.add({
      title: `Draft ${count} saved`,
      description: 'You can find it in your drafts.',
    })
  }
</script>

<Toast.Provider {toastManager} {...play('Provider')}>
  <button type="button" class="button" onclick={add}>Save draft</button>
  <Toast.Portal {...play('Portal')}>
    <Toast.Viewport class="toast-viewport" {...play('Viewport')}>
      <ToastList />
    </Toast.Viewport>
  </Toast.Portal>
</Toast.Provider>
