import { Dialog } from '@hamur/ui-react/dialog'

export default function DialogUncontainedExample() {
  return (
    <Dialog.Root>
      <Dialog.Trigger className="button">Open dialog</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Backdrop className="backdrop" />
        <Dialog.Viewport className="uncontained-viewport">
          <Dialog.Popup className="uncontained-root">
            <Dialog.Close className="uncontained-close" aria-label="Close">
              <XIcon />
            </Dialog.Close>
            <div className="uncontained-popup" />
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
      strokeLinecap="square"
      strokeLinejoin="round"
      className="icon"
    >
      <path d="m2.5 2.5 11 11m-11 0 11-11" />
    </svg>
  )
}
