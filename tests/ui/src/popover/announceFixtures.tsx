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

/** Sibling triggers in the order of `order`, each with a payload the Viewport shows. */
export function Several(props: { order: string[]; children?: React.ReactNode }) {
  return (
    <div>
      <Popover.Root announce>
        {props.order.map((name) => (
          <Popover.Trigger key={name} id={name} data-testid={name}>
            {name}
          </Popover.Trigger>
        ))}
        <Popover.Portal>
          <Popover.Positioner>
            <Popover.Popup data-testid="popup">{props.children ?? TEXT}</Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    </div>
  )
}

export const SWITCH_STYLE = `
.note-current > [data-current] { transition: opacity 3s; }
.note-current > [data-current][data-starting-style] { opacity: 0; }`

export function Switching() {
  return (
    <div>
      <style>{SWITCH_STYLE}</style>
      <Popover.Root announce>
        {({ payload }: { payload: unknown }) => (
          <React.Fragment>
            <Popover.Trigger data-testid="one" payload="First note.">
              One
            </Popover.Trigger>
            <Popover.Trigger data-testid="two" payload="Second note.">
              Two
            </Popover.Trigger>
            <Popover.Portal>
              <Popover.Positioner>
                <Popover.Popup data-testid="popup">
                  <Popover.Viewport className="note-current">{payload as string}</Popover.Viewport>
                </Popover.Popup>
              </Popover.Positioner>
            </Popover.Portal>
          </React.Fragment>
        )}
      </Popover.Root>
    </div>
  )
}

export const trigger = () => screen.getByTestId('trigger')
export const popup = () => screen.queryByTestId('popup')

export const regions = () =>
  Array.from(document.querySelectorAll<HTMLElement>('[role="status"][aria-live="polite"]'))

export const spoken = () => regions().map((region) => region.textContent)
