import { Toast } from '@hamur/ui-react/toast'

export default function ToastUndoExample() {
  return (
    <Toast.Provider>
      <Form />
      <Toast.Portal>
        <Toast.Viewport className="toast-stack-viewport">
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
    <button type="button" className="button" onClick={action}>
      Perform action
    </button>
  )
}

function ToastList() {
  const { toasts } = Toast.useToastManager()
  return toasts.map((toast) => (
    <Toast.Root key={toast.id} toast={toast} className="toast-stack">
      <Toast.Content className="toast-stack-content">
        <div className="toast-stack-text with-action">
          <div className="toast-stack-message">
            <Toast.Title className="toast-stack-title" />
            <Toast.Description className="toast-stack-description" />
          </div>
          <Toast.Action className="toast-stack-button" />
        </div>
      </Toast.Content>
    </Toast.Root>
  ))
}
