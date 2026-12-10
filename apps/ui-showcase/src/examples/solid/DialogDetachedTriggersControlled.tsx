import { createSignal, Show } from 'solid-js'
import { Dialog } from '@hamur/ui-solid/dialog'
import type { DialogChangeEventDetails } from '@hamur/ui-solid/dialog'

const demoDialog = Dialog.createHandle<number>()

export default function DialogDetachedTriggersControlledExample() {
  const [open, setOpen] = createSignal(false)
  const [triggerId, setTriggerId] = createSignal<string | null>(null)

  const handleOpenChange = (isOpen: boolean, eventDetails: DialogChangeEventDetails) => {
    setOpen(isOpen)
    setTriggerId(eventDetails.trigger?.id ?? null)
  }

  return (
    <>
      <div class="button-row">
        <Dialog.Trigger class="button" handle={demoDialog} id="trigger-1" payload={1}>
          Open 1
        </Dialog.Trigger>
        <Dialog.Trigger class="button" handle={demoDialog} id="trigger-2" payload={2}>
          Open 2
        </Dialog.Trigger>
        <Dialog.Trigger class="button" handle={demoDialog} id="trigger-3" payload={3}>
          Open 3
        </Dialog.Trigger>
        <button
          class="button"
          type="button"
          onClick={() => {
            setTriggerId('trigger-2')
            setOpen(true)
          }}
        >
          Open programmatically
        </button>
      </div>

      <Dialog.Root
        handle={demoDialog}
        open={open()}
        onOpenChange={handleOpenChange}
        triggerId={triggerId()}
      >
        {(arg) => (
          <Dialog.Portal>
            <Dialog.Backdrop class="backdrop" />
            <Dialog.Popup class="dialog">
              <Show when={arg.payload !== undefined}>
                <Dialog.Title class="dialog-title">Dialog {arg.payload}</Dialog.Title>
              </Show>
              <div class="actions">
                <Dialog.Close class="button">Close</Dialog.Close>
              </div>
            </Dialog.Popup>
          </Dialog.Portal>
        )}
      </Dialog.Root>
    </>
  )
}
