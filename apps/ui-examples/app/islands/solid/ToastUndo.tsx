import { For } from 'solid-js'
import { Toast } from '@hamur/ui-solid/toast'

export default function ToastUndoExample() {
  return (
    <Toast.Provider>
      <Form />
      <Toast.Portal>
        <Toast.Viewport class="toast-stack-viewport">
          <ToastList />
        </Toast.Viewport>
      </Toast.Portal>
    </Toast.Provider>
  )
}

function Form() {
  const toastManager = Toast.useToastManager()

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

  return (
    <button type="button" class="button" onClick={action}>
      Perform action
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
            <div class="toast-stack-text with-action">
              <div class="toast-stack-message">
                <Toast.Title class="toast-stack-title" />
                <Toast.Description class="toast-stack-description" />
              </div>
              <Toast.Action class="toast-stack-button" />
            </div>
          </Toast.Content>
        </Toast.Root>
      )}
    </For>
  )
}
