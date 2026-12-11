import { For } from 'solid-js'
import { Toast } from '@hamur/ui-solid/toast'

export default function ToastVaryingHeightsExample() {
  return (
    <Toast.Provider>
      <ToastButton />
      <Toast.Portal>
        <Toast.Viewport class="toast-stack-viewport">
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
    const description = TEXTS[Math.floor(Math.random() * TEXTS.length)]
    toastManager.add({
      title: `Toast ${count} created`,
      description,
    })
  }

  return (
    <button type="button" class="button" onClick={createToast}>
      Create varying height toast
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

const TEXTS = [
  'Short message.',
  'A bit longer message that spans two lines.',
  'This is a longer description that intentionally takes more vertical space to demonstrate stacking with varying heights.',
  'An even longer description that should span multiple lines so we can verify the clamped collapsed height and smooth expansion animation when hovering or focusing the viewport.',
]
