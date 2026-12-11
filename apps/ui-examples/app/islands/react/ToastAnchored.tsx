import * as React from 'react'
import { Toast } from '@hamur/ui-react/toast'
import { Button } from '@hamur/ui-react/button'

const anchoredToastManager = Toast.createToastManager()

export default function ToastAnchoredExample() {
  return (
    <Toast.Provider toastManager={anchoredToastManager}>
      <AnchoredToasts />
      <CopyButton />
    </Toast.Provider>
  )
}

function CopyButton() {
  const [copied, setCopied] = React.useState(false)
  const buttonRef = React.useRef<HTMLButtonElement | null>(null)

  function handleCopy() {
    setCopied(true)

    anchoredToastManager.add({
      description: 'Copied',
      positionerProps: {
        anchor: buttonRef.current,
        sideOffset: 10,
      },
      timeout: 1500,
      onClose() {
        setCopied(false)
      },
    })
  }

  return (
    <Button
      ref={buttonRef}
      className="icon-square"
      onClick={handleCopy}
      aria-label="Copy to clipboard"
      disabled={copied}
      focusableWhenDisabled
    >
      {copied ? <CheckIcon /> : <ClipboardIcon />}
    </Button>
  )
}

function AnchoredToasts() {
  const { toasts } = Toast.useToastManager()
  return (
    <Toast.Portal>
      <Toast.Viewport className="toast-anchored-viewport">
        {toasts.map((toast) => (
          <Toast.Positioner key={toast.id} toast={toast} className="toast-anchored-positioner">
            <Toast.Root toast={toast} className="toast-anchored">
              <Toast.Content>
                <Toast.Description />
              </Toast.Content>
            </Toast.Root>
          </Toast.Positioner>
        ))}
      </Toast.Viewport>
    </Toast.Portal>
  )
}

function ClipboardIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      style={{ display: 'block' }}
    >
      <rect width="8" height="4" x="8" y="2" rx="1" ry="1" />
      <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
    </svg>
  )
}

function CheckIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      style={{ display: 'block' }}
    >
      <path d="m2.5 8.5 4 4 7-9" />
    </svg>
  )
}
