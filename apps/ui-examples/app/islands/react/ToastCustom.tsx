import { Toast } from '@hamur/ui-react/toast'

interface CustomToastData {
  userId: string
}

function isCustomToast(
  toast: Toast.Root.ToastObject,
): toast is Toast.Root.ToastObject<CustomToastData> {
  return toast.data?.userId !== undefined
}

export default function ToastCustomExample() {
  return (
    <Toast.Provider>
      <CustomToast />
      <Toast.Portal>
        <Toast.Viewport className="toast-stack-viewport">
          <ToastList />
        </Toast.Viewport>
      </Toast.Portal>
    </Toast.Provider>
  )
}

function CustomToast() {
  const toastManager = Toast.useToastManager()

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
    <button type="button" className="button" onClick={action}>
      Create custom toast
    </button>
  )
}

function ToastList() {
  const { toasts } = Toast.useToastManager()
  return toasts.map((toast) => (
    <Toast.Root key={toast.id} toast={toast} className="toast-stack">
      <Toast.Content className="toast-stack-content">
        <div className="toast-stack-text">
          <Toast.Title className="toast-stack-title">{toast.title}</Toast.Title>
          {isCustomToast(toast) && toast.data ? (
            <Toast.Description className="toast-stack-description">
              data.userId is {toast.data.userId}
            </Toast.Description>
          ) : (
            <Toast.Description className="toast-stack-description" />
          )}
        </div>
        <Toast.Close className="toast-stack-button">Dismiss</Toast.Close>
      </Toast.Content>
    </Toast.Root>
  ))
}
