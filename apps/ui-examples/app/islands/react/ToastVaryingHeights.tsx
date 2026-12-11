import * as React from 'react'
import { Toast } from '@hamur/ui-react/toast'

export default function ToastVaryingHeightsExample() {
  return (
    <Toast.Provider>
      <ToastButton />
      <Toast.Portal>
        <Toast.Viewport className="toast-stack-viewport">
          <ToastList />
        </Toast.Viewport>
      </Toast.Portal>
    </Toast.Provider>
  )
}

function ToastButton() {
  const toastManager = Toast.useToastManager()
  const countRef = React.useRef(0)

  function createToast() {
    countRef.current += 1
    const description = TEXTS[Math.floor(Math.random() * TEXTS.length)]
    toastManager.add({
      title: `Toast ${countRef.current} created`,
      description,
    })
  }

  return (
    <button type="button" className="button" onClick={createToast}>
      Create varying height toast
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

const TEXTS = [
  'Short message.',
  'A bit longer message that spans two lines.',
  'This is a longer description that intentionally takes more vertical space to demonstrate stacking with varying heights.',
  'An even longer description that should span multiple lines so we can verify the clamped collapsed height and smooth expansion animation when hovering or focusing the viewport.',
]
