import { For } from 'solid-js'
import { Toast } from '@hamur/ui-solid/toast'

export default function ToastDeduplicateExample() {
  return (
    <Toast.Provider>
      <PulseToastButton />
      <Toast.Portal>
        <Toast.Viewport class="toast-stack-viewport">
          <ToastList />
        </Toast.Viewport>
      </Toast.Portal>
    </Toast.Provider>
  )
}

function PulseToastButton() {
  const toastManager = Toast.useToastManager()

  function createToast() {
    toastManager.add({
      id: 'save-status',
      title: 'Draft saved',
      description: 'Click again while it is visible to replay the pulse.',
    })
  }

  return (
    <button type="button" class="button" onClick={createToast}>
      Save draft
    </button>
  )
}

// New toasts start with `updateKey: 0`, so the first add skips the replay pulse.
const classOf = (updateKey: number | undefined) =>
  updateKey ? `toast-stack ${updateKey % 2 === 0 ? 'pulse-even' : 'pulse-odd'}` : 'toast-stack'

function ToastList() {
  const toastManager = Toast.useToastManager()
  return (
    <For each={toastManager.toasts} keyed={(toast) => toast.id}>
      {(toast) => (
        <Toast.Root toast={toast()} class={classOf(toast().updateKey)}>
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
