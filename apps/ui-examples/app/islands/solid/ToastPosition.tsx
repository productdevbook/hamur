import { For } from 'solid-js'
import { Toast } from '@hamur/ui-solid/toast'

export default function ToastPositionExample() {
  return (
    <Toast.Provider>
      <ToastButton />
      <Toast.Portal>
        <Toast.Viewport class="toast-stack-viewport top">
          <ToastList />
        </Toast.Viewport>
      </Toast.Portal>
    </Toast.Provider>
  )
}

function ToastButton() {
  const toastManager = Toast.useToastManager()
  let count = 0

  function createToast() {
    count += 1
    toastManager.add({
      title: `Toast ${count} created`,
      description: 'This is a toast notification.',
    })
  }

  return (
    <button type="button" class="button" onClick={createToast}>
      Create toast
    </button>
  )
}

function ToastList() {
  const toastManager = Toast.useToastManager()
  return (
    <For each={toastManager.toasts} keyed={(toast) => toast.id}>
      {(toast) => (
        <Toast.Root toast={toast()} swipeDirection="up" class="toast-stack top">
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
