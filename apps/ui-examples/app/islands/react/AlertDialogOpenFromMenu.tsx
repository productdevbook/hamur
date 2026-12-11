import * as React from 'react'
import { AlertDialog } from '@hamur/ui-react/alert-dialog'
import { Menu } from '@hamur/ui-react/menu'

export default function AlertDialogOpenFromMenuExample() {
  const [dialogOpen, setDialogOpen] = React.useState(false)

  return (
    <React.Fragment>
      <Menu.Root>
        <Menu.Trigger className="button">
          Playlist <CaretDownIcon />
        </Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner sideOffset={8} align="start">
            <Menu.Popup className="menu">
              <Menu.Item className="menu-item">Play</Menu.Item>
              <Menu.Item className="menu-item">Share</Menu.Item>
              <Menu.Separator className="menu-separator" />
              {/* Open the alert dialog when the menu item is clicked */}
              <Menu.Item className="menu-item" onClick={() => setDialogOpen(true)}>
                Delete…
              </Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>

      {/* Control the alert dialog state */}
      <AlertDialog.Root open={dialogOpen} onOpenChange={setDialogOpen}>
        <AlertDialog.Portal>
          <AlertDialog.Backdrop className="backdrop" />
          <AlertDialog.Popup className="dialog">
            <div className="dialog-intro">
              <AlertDialog.Title className="dialog-title">Delete playlist?</AlertDialog.Title>
              <AlertDialog.Description className="muted">
                You can't undo this action.
              </AlertDialog.Description>
            </div>
            <div className="actions">
              <AlertDialog.Close className="button">Cancel</AlertDialog.Close>
              <AlertDialog.Close className="button danger">Delete</AlertDialog.Close>
            </div>
          </AlertDialog.Popup>
        </AlertDialog.Portal>
      </AlertDialog.Root>
    </React.Fragment>
  )
}

function CaretDownIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" className="icon">
      <path d="M12 6H4l4 4.5z" />
    </svg>
  )
}
