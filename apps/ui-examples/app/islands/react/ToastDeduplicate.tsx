import { Toast } from '@hamur/ui-react/toast'

export default function ToastDeduplicateExample() {
  return (
    <Toast.Provider>
      <PulseToastButton />
      <Toast.Portal>
        <Toast.Viewport className="toast-stack-viewport">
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
    <button type="button" className="button" onClick={createToast}>
      Save draft
    </button>
  )
}

function ToastList() {
  const { toasts } = Toast.useToastManager()
  return toasts.map((toast) => <PulseToastItem key={toast.id} toast={toast} />)
}

function PulseToastItem({ toast }: { toast: Toast.Root.ToastObject }) {
  let pulseClassName: string | null = null

  // New toasts start with `updateKey: 0`, so the first add skips the replay pulse.
  if (toast.updateKey) {
    pulseClassName = toast.updateKey % 2 === 0 ? 'pulse-even' : 'pulse-odd'
  }

  const className = ['toast-stack', pulseClassName].filter(Boolean).join(' ')

  return (
    <Toast.Root toast={toast} className={className}>
      <Toast.Content className="toast-stack-content">
        <div className="toast-stack-text">
          <Toast.Title className="toast-stack-title" />
          <Toast.Description className="toast-stack-description" />
        </div>
        <Toast.Close className="toast-stack-button">Dismiss</Toast.Close>
      </Toast.Content>
    </Toast.Root>
  )
}
