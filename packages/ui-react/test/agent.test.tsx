import * as React from 'react'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { defineAgentSuite, LONG_LABEL } from '../../../tests/ui/src/agent'
import type { AgentCallbacks } from '../../../tests/ui/src/agent'
import { Field } from '../src/field'
import { Popover } from '../src/popover'
import { Switch } from '../src/switch'
import { defineSafetySuite } from '../../../tests/ui/src/agent/safety'
import { PasswordInput } from '../src/password-input'
import { OTPField } from '../src/otp-field'
import { PaymentCard } from '../src/payment-card'
import { Input } from '../src/input'
import { FileUpload } from '../src/file-upload'
import { Listbox } from '../src/listbox'
import { Form } from '../src/form'
import { DateField } from '../src/date-field'
import { Virtualizer } from '../src/virtualizer'
import { Checkbox } from '../src/checkbox'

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

defineSafetySuite(async (fixture, container) => {
  const root = createRoot(container)
  function content() {
    switch (fixture) {
      case 'late':
        return <Checkbox.Root aria-label="Late" />
      case 'many-items':
        return (
          <Listbox.Root>
            {Array.from({ length: 200 }, (_, i) => (
              <Listbox.Item key={i} value={i}>
                City {i}
              </Listbox.Item>
            ))}
          </Listbox.Root>
        )
      case 'readonly':
        return <Switch.Root aria-label="Control" readOnly />
      case 'controlled':
        return <Switch.Root aria-label="Control" checked={false} onCheckedChange={() => {}} />
      case 'pending':
        return (
          <Switch.Root aria-label="Control" checkedChangeAction={() => new Promise(() => {})} />
        )
      case 'shadow':
        return <Switch.Root aria-labelledby="elsewhere" />
      case 'frame':
        return <Switch.Root aria-label="frame" />
      case 'secrets':
        return (
          <>
            <PasswordInput.Root visible>
              <PasswordInput.Input defaultValue="canary" autoComplete="off" />
              <span id="linked">canary</span>
            </PasswordInput.Root>
            <OTPField.Root length={4} defaultValue="1234">
              {[0, 1, 2, 3].map((i) => (
                <OTPField.Input key={i} />
              ))}
            </OTPField.Root>
            <PaymentCard.Root>
              <PaymentCard.Number defaultValue="1234" />
              <PaymentCard.Cvc defaultValue="123" />
            </PaymentCard.Root>
            <Input id="native" type="password" defaultValue="canary" aria-describedby="error" />
            <label htmlFor="native" id="private-label">
              canary
            </label>
            <span id="error">canary</span>
            <Switch.Root aria-labelledby="private-label error" />
            <label id="code-label" htmlFor="token">
              canary
            </label>
            <input id="token" autoComplete="section-b ONE-TIME-CODE" />
            <Switch.Root aria-labelledby="code-label" />
            <Input autoComplete="section-a billing cc-number" defaultValue="canary" />
            <Input autoComplete="one-time-code" defaultValue="canary" />
            <Switch.Root aria-labelledby="linked" />
            <Switch.Root aria-label="Control" />
            <Field.Root invalid>
              <Field.Control type="password" />
              <Field.Error>canary</Field.Error>
            </Field.Root>
          </>
        )
      case 'objects':
        return (
          <>
            <FileUpload.Root defaultValue={[new File(['fixture'], 'sample.txt')]}>
              <FileUpload.Trigger>Choose</FileUpload.Trigger>
            </FileUpload.Root>
            <Listbox.Root value={{ private: new Blob() }}>
              <Listbox.Item value="a">A</Listbox.Item>
            </Listbox.Root>
          </>
        )
      case 'large':
        return (
          <>
            <Input defaultValue={'a'.repeat(1048576)} />
            {Array.from({ length: 60 }, (_, i) => (
              <Switch.Root key={i} aria-label={'界'.repeat(200)} />
            ))}
          </>
        )
      case 'items':
        return (
          <Listbox.Root defaultValue="canary">
            <Listbox.Item value="a">Oslo</Listbox.Item>
            <Listbox.Item data-agent-hidden="" value="canary">
              canary
            </Listbox.Item>
            <Listbox.Item value="c">
              <span data-agent-secret="">canary</span>
            </Listbox.Item>
          </Listbox.Root>
        )
      case 'form':
        return (
          <Form>
            <DateField.Root defaultValue="2024-02-29">
              <DateField.Input />
            </DateField.Root>
            <Virtualizer
              items={Array.from({ length: 10000 }, (_, i) => i)}
              estimatedItemHeight={30}
              style={{ height: 120 }}
            >
              {(v, i, p) => <div {...p}>City {v}</div>}
            </Virtualizer>
          </Form>
        )
      default:
        return <Switch.Root aria-label="Control" />
    }
  }
  flushSync(() => root.render(content()))
  await frame()
  return () => root.unmount()
})
