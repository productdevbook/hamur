import { Dialog } from '@hamur/ui-solid/dialog'

export default function DialogUncontainedExample() {
  return (
    <Dialog.Root>
      <Dialog.Trigger class="button">Open dialog</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Backdrop class="backdrop" />
        <Dialog.Viewport class="uncontained-viewport">
          <Dialog.Popup class="uncontained-root">
            <Dialog.Close class="uncontained-close" aria-label="Close">
              <XIcon />
            </Dialog.Close>
            <div class="uncontained-popup" />
          </Dialog.Popup>
        </Dialog.Viewport>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

function XIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      stroke-linecap="square"
      stroke-linejoin="round"
      class="icon"
    >
      <path d="m2.5 2.5 11 11m-11 0 11-11" />
    </svg>
  )
}
