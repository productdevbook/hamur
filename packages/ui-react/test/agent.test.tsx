import * as React from 'react'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { defineAgentSuite, LONG_LABEL } from '../../../tests/ui/src/agent'
import type { AgentCallbacks } from '../../../tests/ui/src/agent'
import { Field } from '../src/field'
import { Popover } from '../src/popover'
import { Switch } from '../src/switch'

// The agent changes state outside React's `act`, as on a page.
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = false

const frame = () => new Promise<void>((resolve) => requestAnimationFrame(() => setTimeout(resolve)))

function Page({ callbacks }: { callbacks: AgentCallbacks }) {
  return (
    <React.Fragment>
      <Field.Root>
        <Field.Label>Email updates</Field.Label>
        <Switch.Root onCheckedChange={callbacks.onCheckedChange} />
      </Field.Root>
      <Switch.Root aria-label="Locked" disabled />
      <div data-agent-secret="">
        <Switch.Root aria-label="Two-factor" defaultChecked />
      </div>
      <div data-agent-hidden="">
        <Switch.Root aria-label="Internal flag" />
      </div>
      <div data-agent-confirm="Deletes every message">
        <Switch.Root aria-label="Purge inbox" />
      </div>
      <div data-agent-hiden="">
        <Switch.Root aria-label="Misspelled" />
      </div>
      <Switch.Root aria-label="Twin" />
      <Switch.Root aria-label="Twin" />
      <Switch.Root aria-label={LONG_LABEL} />
      <Popover.Root onOpenChange={callbacks.onOpenChange}>
        <Popover.Trigger>Settings</Popover.Trigger>
        <Popover.Portal>
          <Popover.Positioner>
            <Popover.Popup aria-label="Settings panel">
              <Switch.Root aria-label="Dark mode" />
              <Popover.Close>Close</Popover.Close>
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    </React.Fragment>
  )
}

defineAgentSuite('React', {
  async mount(callbacks) {
    const container = document.createElement('div')
    document.body.append(container)
    const root = createRoot(container)
    flushSync(() => root.render(<Page callbacks={callbacks} />))
    await frame()
    return {
      container,
      unmount: () => root.unmount(),
    }
  },
  flush: frame,
})
