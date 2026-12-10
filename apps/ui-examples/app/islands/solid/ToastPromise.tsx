import { For } from 'solid-js'
import { Toast } from '@hamur/ui-solid/toast'

export default function ToastPromiseExample() {
  return (
    <Toast.Provider>
      <PromiseDemo />
      <Toast.Portal>
        <Toast.Viewport class="toast-stack-viewport">
          <ToastList />
        </Toast.Viewport>
      </Toast.Portal>
    </Toast.Provider>
  )
}

function PromiseDemo() {
  const toastManager = Toast.useToastManager()

  function runPromise() {
    toastManager
      .promise(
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

  return (
    <button type="button" class="button" onClick={runPromise}>
      Run promise
    </button>
  )
}

function ToastList() {
  const toastManager = Toast.useToastManager()
  return (
    <For each={toastManager.toasts} keyed={(toast) => toast.id}>
      {(toast) => (
        <Toast.Root toast={toast()} class="toast-stack">
          <Toast.Content class="toast-stack-content">
            <div class="toast-stack-text">
              <Toast.Title class="toast-stack-title" />
              <Toast.Description class="toast-stack-description" />
            </div>
            <Toast.Close class="toast-stack-button">Dismiss</Toast.Close>
          </Toast.Content>
        </Toast.Root>
      )}
    </For>
  )
}
