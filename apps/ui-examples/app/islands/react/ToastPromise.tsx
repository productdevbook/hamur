import { Toast } from '@hamur/ui-react/toast'

export default function ToastPromiseExample() {
  return (
    <Toast.Provider>
      <PromiseDemo />
      <Toast.Portal>
        <Toast.Viewport className="toast-stack-viewport">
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
    <button type="button" className="button" onClick={runPromise}>
      Run promise
    </button>
  )
}

function ToastList() {
  const { toasts } = Toast.useToastManager()
  return toasts.map((toast) => (
    <Toast.Root key={toast.id} toast={toast} className="toast-stack">
      <Toast.Content className="toast-stack-content">
        <div className="toast-stack-text">
          <Toast.Title className="toast-stack-title" />
          <Toast.Description className="toast-stack-description" />
        </div>
        <Toast.Close className="toast-stack-button">Dismiss</Toast.Close>
      </Toast.Content>
    </Toast.Root>
  ))
}
