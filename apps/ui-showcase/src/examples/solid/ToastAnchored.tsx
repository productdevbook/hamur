import { For, Show, createSignal } from 'solid-js'
import { Toast } from '@hamur/ui-solid/toast'
import { Button } from '@hamur/ui-solid/button'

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
  const [copied, setCopied] = createSignal(false)
  let button: HTMLButtonElement | undefined

  function handleCopy() {
    setCopied(true)

    anchoredToastManager.add({
      description: 'Copied',
      positionerProps: {
        anchor: button,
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
      ref={(el: HTMLButtonElement) => (button = el)}
      class="icon-square"
      onClick={handleCopy}
      aria-label="Copy to clipboard"
      disabled={copied()}
      focusableWhenDisabled
    >
      <Show when={copied()} fallback={<ClipboardIcon />}>
        <CheckIcon />
      </Show>
    </Button>
  )
}

function AnchoredToasts() {
  const toastManager = Toast.useToastManager()
  return (
    <Toast.Portal>
      <Toast.Viewport class="toast-anchored-viewport">
        <For each={toastManager.toasts} keyed={(toast) => toast.id}>
          {(toast) => (
            <Toast.Positioner toast={toast()} class="toast-anchored-positioner">
              <Toast.Root toast={toast()} class="toast-anchored">
                <Toast.Content>
                  <Toast.Description />
                </Toast.Content>
              </Toast.Root>
            </Toast.Positioner>
          )}
        </For>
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
      stroke-width="1.5"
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
