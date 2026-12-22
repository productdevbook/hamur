import * as React from 'react'
import { Dialog } from '@base-ui/react/dialog'
import { Popover } from '@base-ui/react/popover'
import { screen } from '@mui/internal-test-utils'

export const TEXT = 'Charged on the first of each month.'

export interface NoteProps {
  rootProps?: Record<string, any>
  triggerProps?: Record<string, any>
  popupProps?: Record<string, any>
  portal?: boolean
  children?: React.ReactNode
}

export function Note(props: NoteProps) {
  const positioner = (
    <Popover.Positioner>
      <Popover.Popup data-testid="popup" {...props.popupProps}>
        {props.children ?? TEXT}
      </Popover.Popup>
    </Popover.Positioner>
  )
  return (
    <Popover.Root announce {...props.rootProps}>
      <Popover.Trigger
        data-testid="trigger"
        aria-label="More about billing"
        {...props.triggerProps}
      >
        i
      </Popover.Trigger>
      {props.portal ? <Popover.Portal>{positioner}</Popover.Portal> : positioner}
    </Popover.Root>
  )
}

export function Scene(props: NoteProps) {
  return (
    <div>
      <button type="button" data-testid="before">
        Before
      </button>
      <Note {...props} />
      <button type="button" data-testid="after">
        After
      </button>
    </div>
  )
}

export function InDialog(props: { onOpenChange?: (open: boolean) => void }) {
  return (
    <Dialog.Root defaultOpen onOpenChange={props.onOpenChange}>
      <Dialog.Portal>
        <Dialog.Popup data-testid="dialog">
          <Dialog.Title>Plan</Dialog.Title>
          <Note />
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

export const trigger = () => screen.getByTestId('trigger')
export const popup = () => screen.queryByTestId('popup')

export const regions = () =>
  Array.from(document.querySelectorAll<HTMLElement>('[role="status"][aria-live="polite"]'))

export const spoken = () => regions().map((region) => region.textContent)
