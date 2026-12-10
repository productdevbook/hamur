import { For } from 'solid-js'
import { Toast } from '@hamur/ui-solid/toast'
import { play } from '../play'

export default function ToastExample() {
  return (
    <Toast.Provider {...play('Provider')}>
      <ToastButton />
      <Toast.Portal {...play('Portal')}>
        <Toast.Viewport class="toast-viewport" {...play('Viewport')}>
          <ToastList />
        </Toast.Viewport>
      </Toast.Portal>
    </Toast.Provider>
  )
}

function ToastButton() {
  const toastManager = Toast.useToastManager()
  let count = 0
  return (
    <button
      type="button"
      class="button"
      onClick={() => {
        count += 1
        toastManager.add({
          title: `Draft ${count} saved`,
          description: 'You can find it in your drafts.',
        })
      }}
    >
      Save draft
    </button>
  )
}

function ToastList() {
  const toastManager = Toast.useToastManager()
  return (
    <For each={toastManager.toasts} keyed={(toast) => toast.id}>
      {(toast) => (
        <Toast.Root toast={toast()} class="toast" {...play('Root')}>
          <Toast.Content class="toast-content" {...play('Content')}>
            <Toast.Title class="toast-title" {...play('Title')} />
            <Toast.Description class="muted" {...play('Description')} />
            <Toast.Close class="toast-close" aria-label="Dismiss" {...play('Close')}>
              Dismiss
            </Toast.Close>
          </Toast.Content>
        </Toast.Root>
      )}
    </For>
  )
}
