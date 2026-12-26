/** Copy feedback: our Toast, mounted once around the pages (`app.tsx`). */
import { Toast } from '@hamur/ui-react/toast'
import type { ReactNode } from 'react'

export function PageToasts({ children }: { children: ReactNode }) {
  return (
    <Toast.Provider timeout={1800}>
      {children}
      <ToastList />
    </Toast.Provider>
  )
}

function ToastList() {
  const { toasts } = Toast.useToastManager()
  return (
    <Toast.Portal>
      <Toast.Viewport aria-label="Site notifications" className="cp-toasts">
        {toasts.map((t) => (
          <Toast.Root key={t.id} toast={t} className="cp-toast">
            <Toast.Title className="cp-toast-title" />
          </Toast.Root>
        ))}
      </Toast.Viewport>
    </Toast.Portal>
  )
}

/** Copies text and says so in a toast. */
export function useCopyText() {
  const toasts = Toast.useToastManager()
  return async (text: string, title = 'Copied') => {
    try {
      await navigator.clipboard.writeText(text)
      toasts.add({ title })
      return true
    } catch {
      toasts.add({ title: 'Copy was blocked: select the text and copy it' })
      return false
    }
  }
}
