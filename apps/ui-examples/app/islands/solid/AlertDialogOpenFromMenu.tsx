import { createSignal } from 'solid-js'
import { AlertDialog } from '@hamur/ui-solid/alert-dialog'
import { Menu } from '@hamur/ui-solid/menu'

export default function AlertDialogOpenFromMenuExample() {
  const [dialogOpen, setDialogOpen] = createSignal(false)

  return (
    <>
      <Menu.Root>
        <Menu.Trigger class="button">
          Playlist <CaretDownIcon />
        </Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner sideOffset={8} align="start">
            <Menu.Popup class="menu">
              <Menu.Item class="menu-item">Play</Menu.Item>
              <Menu.Item class="menu-item">Share</Menu.Item>
              <Menu.Separator class="menu-separator" />
              {/* Open the alert dialog when the menu item is clicked */}
              <Menu.Item class="menu-item" onClick={() => setDialogOpen(true)}>
                Delete…
              </Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>

      {/* Control the alert dialog state */}
      <AlertDialog.Root open={dialogOpen()} onOpenChange={(open) => setDialogOpen(open)}>
        <AlertDialog.Portal>
          <AlertDialog.Backdrop class="backdrop" />
          <AlertDialog.Popup class="dialog">
            <div class="dialog-intro">
              <AlertDialog.Title class="dialog-title">Delete playlist?</AlertDialog.Title>
              <AlertDialog.Description class="muted">
                You can't undo this action.
              </AlertDialog.Description>
            </div>
            <div class="actions">
              <AlertDialog.Close class="button">Cancel</AlertDialog.Close>
              <AlertDialog.Close class="button danger">Delete</AlertDialog.Close>
            </div>
          </AlertDialog.Popup>
        </AlertDialog.Portal>
      </AlertDialog.Root>
    </>
  )
}

function CaretDownIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" class="icon">
      <path d="M12 6H4l4 4.5z" />
    </svg>
  )
}
