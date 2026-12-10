import { createComponent } from 'solid-js'
import { popoverTags } from '@hamur/ui-dom/popover'
import { trackedPopover } from '@hamur/ui-behavior-tests/extend'
import { createParts, usePart } from '../src/primitive-api'

const TrackedPopover = createParts(trackedPopover, popoverTags)

const OpenCount = () => usePart(trackedPopover, 'count', {}, 'span')

/** The extended Popover of the extension scenarios, without JSX: one module for the client and the server. */
export const trackedApp = (onClick?: (event: unknown) => void) => () =>
  createComponent(TrackedPopover.Root, {
    get children() {
      return [
        createComponent(TrackedPopover.Trigger, { onClick, children: 'Open' }),
        createComponent(OpenCount, {}),
        createComponent(TrackedPopover.Portal, {
          get children() {
            return createComponent(TrackedPopover.Positioner, {
              get children() {
                return createComponent(TrackedPopover.Popup, { children: 'Content' })
              },
            })
          },
        }),
      ]
    },
  })
