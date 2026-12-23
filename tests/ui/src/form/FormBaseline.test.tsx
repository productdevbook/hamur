import * as React from 'react'
import { describe, expect, it } from 'vitest'
import { act, fireEvent, screen } from '@mui/internal-test-utils'
import { Checkbox } from '@base-ui/react/checkbox'
import { Combobox } from '@base-ui/react/combobox'
import { Field } from '@base-ui/react/field'
import { Form } from '@base-ui/react/form'
import { NumberField } from '@base-ui/react/number-field'
import { Radio } from '@base-ui/react/radio'
import { RadioGroup } from '@base-ui/react/radio-group'
import { Select } from '@base-ui/react/select'
import { Slider } from '@base-ui/react/slider'
import { Switch } from '@base-ui/react/switch'
import { createRenderer } from '#test-utils'

async function settle() {
  for (let i = 0; i < 4; i += 1) {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 5))
    })
  }
}

const form = () => screen.getByTestId<HTMLFormElement>('form')
const email = () => screen.getByTestId<HTMLInputElement>('email')
const isDirty = (testId: string) => screen.getByTestId(testId).hasAttribute('data-dirty')
const type = (value: string) => fireEvent.change(email(), { target: { value } })
const send = () => fireEvent.click(screen.getByRole('button', { name: 'Send' }))
const values = () => Object.fromEntries(new FormData(form()))
const reset = async () => {
  await act(async () => form().reset())
  await settle()
}

function EmailForm(props: { submitAction?: (() => any) | undefined }) {
  return (
    <Form data-testid="form" submitAction={props.submitAction}>
      <Field.Root name="email" data-testid="field">
        <Field.Control defaultValue="a@b.c" data-testid="email" />
      </Field.Root>
      <button type="submit">Send</button>
    </Form>
  )
}

describe('<Form /> baseline', () => {
  const { render } = createRenderer()

  it('is the saved values after a `submitAction` that succeeded', async () => {
    await render(<EmailForm submitAction={() => Promise.resolve()} />)
    type('new')
    expect(isDirty('field')).toBe(true)
    send()
    await settle()
    expect(isDirty('field')).toBe(false)
    type('a@b.c')
    expect(isDirty('field')).toBe(true)
    type('new')
    expect(isDirty('field')).toBe(false)
  })

  it('leaves a value changed while the action ran dirty', async () => {
    let resolve!: () => void
    const run = new Promise<void>((done) => {
      resolve = done
    })
    await render(<EmailForm submitAction={() => run} />)
    type('sent')
    send()
    await settle()
    type('newer')
    resolve()
    await settle()
    expect(isDirty('field')).toBe(true)
    type('sent')
    expect(isDirty('field')).toBe(false)
  })

  it('stays after returned errors', async () => {
    await render(<EmailForm submitAction={async () => ({ errors: { email: 'Taken' } })} />)
    type('new')
    send()
    await settle()
    expect(isDirty('field')).toBe(true)
  })

  it('comes back on a reset, with the field clean', async () => {
    await render(<EmailForm />)
    type('new')
    expect(isDirty('field')).toBe(true)
    await reset()
    expect(email().value).toBe('a@b.c')
    expect(isDirty('field')).toBe(false)
  })

  it('is what every control goes back to on a reset, before a save and after it', async () => {
    await render(
      <Form data-testid="form" submitAction={() => Promise.resolve()}>
        <Field.Root name="email" data-testid="field">
          <Field.Control defaultValue="a@b.c" data-testid="email" />
        </Field.Root>
        <Field.Root name="news" data-testid="news-field">
          <Checkbox.Root value="yes" data-testid="news" />
        </Field.Root>
        <Field.Root name="dark" data-testid="dark-field">
          <Switch.Root value="yes" defaultChecked data-testid="dark" />
        </Field.Root>
        <Field.Root name="size" data-testid="size-field">
          <RadioGroup defaultValue="s">
            <Radio.Root value="s" data-testid="size-s" />
            <Radio.Root value="m" data-testid="size-m" />
          </RadioGroup>
        </Field.Root>
        <Field.Root name="count" data-testid="count-field">
          <NumberField.Root defaultValue={1}>
            <NumberField.Group>
              <NumberField.Input data-testid="count" />
            </NumberField.Group>
          </NumberField.Root>
        </Field.Root>
        <button type="submit">Send</button>
      </Form>,
    )
    const change = async () => {
      type('new')
      fireEvent.click(screen.getByTestId('news'))
      fireEvent.click(screen.getByTestId('dark'))
      fireEvent.click(screen.getByTestId('size-m'))
      fireEvent.change(screen.getByTestId('count'), { target: { value: '5' } })
      await settle()
    }
    const fields = ['field', 'news-field', 'dark-field', 'size-field', 'count-field']
    const first = { email: 'a@b.c', dark: 'yes', size: 's', count: '1' }
    const second = { email: 'new', news: 'yes', size: 'm', count: '5' }
    expect(values()).toEqual(first)

    await change()
    expect(values()).toEqual(second)
    expect(fields.filter(isDirty)).toEqual(fields)
    await reset()
    expect(values()).toEqual(first)
    expect(fields.filter(isDirty)).toEqual([])

    await change()
    send()
    await settle()
    expect(fields.filter(isDirty)).toEqual([])
    type('other')
    fireEvent.click(screen.getByTestId('news'))
    fireEvent.click(screen.getByTestId('dark'))
    fireEvent.click(screen.getByTestId('size-s'))
    fireEvent.change(screen.getByTestId('count'), { target: { value: '9' } })
    await settle()
    expect(fields.filter(isDirty)).toEqual(fields)
    await reset()
    expect(values()).toEqual(second)
    expect(fields.filter(isDirty)).toEqual([])
  })

  it('takes the text of a number field and a slider back on a reset', async () => {
    await render(
      <Form data-testid="form">
        <NumberField.Root name="count" defaultValue={1}>
          <NumberField.Input data-testid="count" />
        </NumberField.Root>
        <Slider.Root name="volume" defaultValue={20}>
          <Slider.Control>
            <Slider.Track>
              <Slider.Thumb aria-label="Volume" />
            </Slider.Track>
          </Slider.Control>
        </Slider.Root>
      </Form>,
    )
    const count = screen.getByTestId<HTMLInputElement>('count')
    fireEvent.change(count, { target: { value: '5' } })
    fireEvent.change(screen.getByRole('slider'), { target: { value: '60' } })
    await settle()
    expect(values()).toEqual({ count: '5', volume: '60' })
    await reset()
    expect(values()).toEqual({ count: '1', volume: '20' })
    expect(count.value).toBe('1')
  })

  it('takes the choice of a combobox and a select back on a reset', async () => {
    const { user } = await render(
      <Form data-testid="form">
        <Combobox.Root name="city" items={['Ankara', 'Izmir']} defaultValue="Ankara">
          <Combobox.Input data-testid="city" />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.List>
                  {(item: string) => (
                    <Combobox.Item key={item} value={item}>
                      {item}
                    </Combobox.Item>
                  )}
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
        <Select.Root name="role" defaultValue="admin">
          <Select.Trigger data-testid="role">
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
      </Form>,
    )
    const city = screen.getByTestId<HTMLInputElement>('city')
    await user.clear(city)
    await user.type(city, 'Iz')
    await user.click(await screen.findByRole('option', { name: 'Izmir' }))
    await settle()
    await user.click(screen.getByTestId('role'))
    await settle()
    await user.keyboard('{ArrowDown}{Enter}')
    await settle()
    expect(values()).toEqual({ city: 'Izmir', role: 'guest' })
    await reset()
    expect(values()).toEqual({ city: 'Ankara', role: 'admin' })
    expect(city.value).toBe('Ankara')
    expect(screen.getByTestId('role').textContent).toBe('admin')
  })
})
