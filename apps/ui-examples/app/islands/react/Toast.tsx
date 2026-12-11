import * as React from 'react'
import { Toast } from '@hamur/ui-react/toast'
import { play } from './_play'

export default function ToastExample() {
  return (
    <Toast.Provider {...play('Provider')}>
      <ToastButton />
      <Toast.Portal {...play('Portal')}>
        <Toast.Viewport className="toast-viewport" {...play('Viewport')}>
          <ToastList />
        </Toast.Viewport>
      </Toast.Portal>
    </Toast.Provider>
  )
}

function ToastButton() {
  const toastManager = Toast.useToastManager()
  const count = React.useRef(0)
  return (
    <button
      type="button"
      className="button"
      onClick={() => {
        count.current += 1
        toastManager.add({
          title: `Draft ${count.current} saved`,
          description: 'You can find it in your drafts.',
        })
      }}
    >
      Save draft
    </button>
  )
}

function ToastList() {
  const { toasts } = Toast.useToastManager()
  return toasts.map((toast) => (
    <Toast.Root key={toast.id} toast={toast} className="toast" {...play('Root')}>
      <Toast.Content className="toast-content" {...play('Content')}>
        <Toast.Title className="toast-title" {...play('Title')} />
        <Toast.Description className="muted" {...play('Description')} />
        <Toast.Close className="toast-close" aria-label="Dismiss" {...play('Close')}>
          Dismiss
        </Toast.Close>
      </Toast.Content>
    </Toast.Root>
  ))
}
