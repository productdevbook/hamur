import * as React from 'react'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { popoverTags } from '@hamur/ui-dom/popover'
import { defineExtendSuite, trackedPopover } from '@hamur/ui-behavior-tests/extend'
import { createParts, usePart } from '../src/primitive-api'
import { Switch } from '../src/switch'

;(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true

const TrackedPopover = createParts(trackedPopover, popoverTags)

function OpenCount() {
  return usePart(trackedPopover, 'count', {}, 'span')
}

function App({ onClick }: { onClick?: ((event: unknown) => void) | undefined }) {
  return (
    <TrackedPopover.Root>
      <TrackedPopover.Trigger onClick={onClick}>Open</TrackedPopover.Trigger>
      <OpenCount />
      <TrackedPopover.Portal>
        <TrackedPopover.Positioner>
          <TrackedPopover.Popup>Content</TrackedPopover.Popup>
        </TrackedPopover.Positioner>
      </TrackedPopover.Portal>
    </TrackedPopover.Root>
  )
}

async function mount(element: React.ReactElement) {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  await act(async () => root.render(element))
  return {
    container,
    act: (fn: () => void) => act(async () => fn()),
    unmount() {
      act(() => root.unmount())
      container.remove()
    },
  }
}

defineExtendSuite('React', {
  popover: (onClick) => mount(<App onClick={onClick} />),
  popoverServerHtml: async () => renderToString(<App />),
  switch: () =>
    mount(
      <Switch.Root>
        <Switch.Thumb />
      </Switch.Root>,
    ),
})
