<script lang="ts">
  import { Toast, createToastManager } from '@hamur/ui-svelte/toast'
  // The list reads the provider's toasts, so it is a component inside it.
  import ToastPromiseList from './_ToastPromiseList.svelte'

  const toastManager = createToastManager()

  function runPromise() {
    toastManager.promise(
      // Simulate an API request with a promise that resolves after 2 seconds
      new Promise<string>((resolve, reject) => {
        const shouldSucceed = Math.random() > 0.3 // 70% success rate
        setTimeout(() => {
          if (shouldSucceed) {
            resolve('operation completed')
          } else {
            reject(new Error('operation failed'))
          }
        }, 2000)
      }),
      {
        loading: 'Loading data…',
        success: (data: string) => `Success: ${data}`,
        error: (err: Error) => `Error: ${err.message}`,
      },
    )
      // The returned promise rejects with the error, which the toast already shows.
      .catch(() => {})
  }
</script>

<Toast.Provider {toastManager}>
  <button type="button" class="button" onclick={runPromise}>Run promise</button>
  <Toast.Portal>
    <Toast.Viewport class="toast-stack-viewport">
      <ToastPromiseList />
    </Toast.Viewport>
  </Toast.Portal>
</Toast.Provider>
