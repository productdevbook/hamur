import * as React from 'react'
import { Toast } from '@hamur/ui-react/toast'

export default function ToastPositionExample() {
  return (
    <Toast.Provider>
      <ToastButton />
      <Toast.Portal>
        <Toast.Viewport className="toast-stack-viewport top">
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
    toastManager.add({
      title: `Toast ${countRef.current} created`,
      description: 'This is a toast notification.',
    })
  }

  return (
    <button type="button" className="button" onClick={createToast}>
      Create toast
    </button>
  )
}

function ToastList() {
  const { toasts } = Toast.useToastManager()
  return toasts.map((toast) => (
    <Toast.Root key={toast.id} toast={toast} swipeDirection="up" className="toast-stack top">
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
