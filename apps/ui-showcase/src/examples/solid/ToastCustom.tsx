import { For, Show } from 'solid-js'
import { Toast } from '@hamur/ui-solid/toast'

interface CustomToastData {
  userId: string
}

export default function ToastCustomExample() {
  return (
    <Toast.Provider>
      <CustomToast />
      <Toast.Portal>
        <Toast.Viewport class="toast-stack-viewport">
          <ToastList />
        </Toast.Viewport>
      </Toast.Portal>
    </Toast.Provider>
  )
}

function CustomToast() {
  const toastManager = Toast.useToastManager<CustomToastData>()

  function action() {
    const data: CustomToastData = {
      userId: '123',
    }

    toastManager.add({
      title: 'Toast with custom data',
      data,
    })
  }

  return (
    <button type="button" class="button" onClick={action}>
      Create custom toast
    </button>
  )
}

function ToastList() {
  const toastManager = Toast.useToastManager<CustomToastData>()
  return (
    <For each={toastManager.toasts} keyed={(toast) => toast.id}>
      {(toast) => (
        <Toast.Root toast={toast()} class="toast-stack">
          <Toast.Content class="toast-stack-content">
            <div class="toast-stack-text">
              <Toast.Title class="toast-stack-title">{toast().title}</Toast.Title>
              <Show
                when={toast().data?.userId !== undefined}
                fallback={<Toast.Description class="toast-stack-description" />}
              >
                <Toast.Description class="toast-stack-description">
                  data.userId is {toast().data?.userId}
                </Toast.Description>
              </Show>
            </div>
            <Toast.Close class="toast-stack-button">Dismiss</Toast.Close>
          </Toast.Content>
        </Toast.Root>
      )}
    </For>
  )
}
