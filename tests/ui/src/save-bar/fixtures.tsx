import * as React from 'react'
import { Checkbox } from '@base-ui/react/checkbox'
import { Combobox } from '@base-ui/react/combobox'
import { Field } from '@base-ui/react/field'
import { Form } from '@base-ui/react/form'
import { NumberField } from '@base-ui/react/number-field'
import { Radio } from '@base-ui/react/radio'
import { RadioGroup } from '@base-ui/react/radio-group'
import { SaveBar } from '@base-ui/react/save-bar'
import { Select } from '@base-ui/react/select'
import { Slider } from '@base-ui/react/slider'
import { Switch } from '@base-ui/react/switch'
import { act, fireEvent, screen } from '@mui/internal-test-utils'

export { SaveBar }

export async function settle(ms = 5) {
  for (let i = 0; i < 4; i += 1) {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, ms))
    })
  }
}

export function deferred<T = void>() {
  let resolve!: (value: T) => void
  let reject!: (reason: unknown) => void
  const promise = new Promise<T>((onResolve, onReject) => {
    resolve = onResolve
    reject = onReject
  })
  return { promise, resolve, reject }
}

export const byTestId = <E extends HTMLElement = HTMLElement>(id: string) =>
  screen.getByTestId(id) as E

export const bar = () => byTestId('bar')
export const status = () => byTestId('status')
export const saveButton = () => byTestId('save')
export const discardButton = () => byTestId('discard')
export const input = (id: string) => byTestId<HTMLInputElement>(id)

export const isShown = () => !bar().hasAttribute('inert') && !bar().hasAttribute('data-hidden')

export async function type(id: string, value: string) {
  await act(async () => {
    input(id).focus()
    fireEvent.change(input(id), { target: { value } })
  })
  await settle()
}

export async function focus(element: HTMLElement) {
  await act(async () => {
    element.focus()
  })
}

export async function click(element: Element) {
  await act(async () => {
    fireEvent.click(element)
  })
  await settle()
}

export async function run(action: () => unknown) {
  await act(async () => {
    await action()
  })
  await settle()
}

export function leave() {
  const event = new Event('beforeunload', { cancelable: true })
  window.dispatchEvent(event)
  return event.defaultPrevented
}

export async function pressSave(target: Element, options: KeyboardEventInit = {}) {
  const isApple = /Mac|iPhone|iPad/.test(navigator.platform)
  const event = new KeyboardEvent('keydown', {
    key: 's',
    code: 'KeyS',
    ctrlKey: !isApple,
    metaKey: isApple,
    bubbles: true,
    cancelable: true,
    ...options,
  })
  await act(async () => {
    target.dispatchEvent(event)
  })
  await settle()
  return event.defaultPrevented
}

export function Bar(props: Record<string, any>) {
  return (
    <SaveBar.Root {...props}>
      <SaveBar.Status data-testid="status" />
      <SaveBar.Bar data-testid="bar">
        <SaveBar.Discard data-testid="discard">Discard</SaveBar.Discard>
        <SaveBar.Save data-testid="save">Save</SaveBar.Save>
      </SaveBar.Bar>
    </SaveBar.Root>
  )
}

export interface PageProps {
  root?: Record<string, any>
  profile?: Record<string, any>
  billing?: Record<string, any>
}

/** A profile form and a billing form, whose city is required, then the bar. */
export function Page({ root = {}, profile = {}, billing = {} }: PageProps) {
  return (
    <div>
      <Form id="profile" data-testid="profile" {...profile}>
        <Field.Root name="name">
          <Field.Control data-testid="name" aria-label="Name" defaultValue="Ada" />
          <Field.Error data-testid="name-error" />
        </Field.Root>
        <Field.Root name="nick">
          <Field.Control data-testid="nick" aria-label="Nickname" defaultValue="Al" />
        </Field.Root>
      </Form>
      <Form id="billing" data-testid="billing" {...billing}>
        <Field.Root name="city">
          <Field.Control data-testid="city" aria-label="City" defaultValue="London" required />
          <Field.Error data-testid="city-error" />
        </Field.Root>
      </Form>
      <Bar forms={['profile', 'billing']} {...root} />
    </div>
  )
}

export interface ControlCase {
  name: string
  control: () => React.ReactNode
  change: (user: {
    click(element: Element): Promise<void>
    keyboard(keys: string): Promise<void>
  }) => unknown
  initial: string | null
  changed: string
}

export const CONTROLS: ControlCase[] = [
  {
    name: 'Checkbox',
    control: () => <Checkbox.Root value="yes" data-testid="control" aria-label="News" />,
    change: () => fireEvent.click(byTestId('control')),
    initial: null,
    changed: 'yes',
  },
  {
    name: 'Switch',
    control: () => <Switch.Root value="yes" data-testid="control" aria-label="Dark" />,
    change: () => fireEvent.click(byTestId('control')),
    initial: null,
    changed: 'yes',
  },
  {
    name: 'Radio Group',
    control: () => (
      <RadioGroup defaultValue="s">
        <Radio.Root value="s" aria-label="Small" />
        <Radio.Root value="m" aria-label="Medium" data-testid="control" />
      </RadioGroup>
    ),
    change: () => fireEvent.click(byTestId('control')),
    initial: 's',
    changed: 'm',
  },
  {
    name: 'Number Field',
    control: () => (
      <NumberField.Root defaultValue={1}>
        <NumberField.Input data-testid="control" aria-label="Count" />
      </NumberField.Root>
    ),
    change: () => fireEvent.change(byTestId('control'), { target: { value: '5' } }),
    initial: '1',
    changed: '5',
  },
  {
    name: 'Slider',
    control: () => (
      <Slider.Root defaultValue={20}>
        <Slider.Control>
          <Slider.Track>
            <Slider.Thumb aria-label="Volume" />
          </Slider.Track>
        </Slider.Control>
      </Slider.Root>
    ),
    change: () => fireEvent.change(screen.getByRole('slider'), { target: { value: '60' } }),
    initial: '20',
    changed: '60',
  },
  {
    name: 'Select',
    control: () => (
      <Select.Root defaultValue="admin">
        <Select.Trigger data-testid="control" aria-label="Role">
          <Select.Value />
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner>
            <Select.Popup>
              <Select.Item value="admin">admin</Select.Item>
              <Select.Item value="guest">guest</Select.Item>
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    ),
    change: async (user) => {
      await user.click(byTestId('control'))
      await settle()
      await user.keyboard('{ArrowDown}{Enter}')
    },
    initial: 'admin',
    changed: 'guest',
  },
  {
    name: 'Combobox',
    control: () => (
      <Combobox.Root items={['Ankara', 'Izmir']} defaultValue="Ankara">
        <Combobox.Input data-testid="control" aria-label="Town" />
        <Combobox.Portal>
          <Combobox.Positioner>
            <Combobox.Popup>
              <Combobox.List>
                {['Ankara', 'Izmir'].map((item) => (
                  <Combobox.Item key={item} value={item}>
                    {item}
                  </Combobox.Item>
                ))}
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    ),
    change: async (user) => {
      await user.click(byTestId('control'))
      await user.keyboard('{Control>}a{/Control}{Backspace}Iz')
      await user.click(await screen.findByRole('option', { name: 'Izmir' }))
    },
    initial: 'Ankara',
    changed: 'Izmir',
  },
  {
    name: 'Combobox with its input in the popup',
    control: () => (
      <Combobox.Root items={['Ankara', 'Izmir']} defaultValue="Ankara">
        <Combobox.Trigger data-testid="control" aria-label="Town">
          <Combobox.Value />
        </Combobox.Trigger>
        <Combobox.Portal>
          <Combobox.Positioner>
            <Combobox.Popup>
              <Combobox.Input aria-label="Search" />
              <Combobox.List>
                {['Ankara', 'Izmir'].map((item) => (
                  <Combobox.Item key={item} value={item}>
                    {item}
                  </Combobox.Item>
                ))}
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    ),
    change: async (user) => {
      await user.click(byTestId('control'))
      await settle()
      await user.click(await screen.findByRole('option', { name: 'Izmir' }))
    },
    initial: 'Ankara',
    changed: 'Izmir',
  },
]
