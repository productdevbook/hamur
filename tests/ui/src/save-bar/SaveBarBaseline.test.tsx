import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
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
import { Bar, settle } from './fixtures'

const form = () => screen.getByTestId<HTMLFormElement>('form')
const email = () => screen.getByTestId<HTMLInputElement>('email')
const isDirty = (testId: string) => screen.getByTestId(testId).hasAttribute('data-dirty')
const type = async (value: string) => {
  fireEvent.change(email(), { target: { value } })
  await settle()
}
const send = () => fireEvent.click(screen.getByRole('button', { name: 'Send' }))
const values = () => Object.fromEntries(new FormData(form()))
const reset = async () => {
  await act(async () => form().reset())
  await settle()
}

function Watched({ children, ...props }: Record<string, any>) {
  return (
    <div>
      <Form id="form" data-testid="form" {...props}>
        {children}
      </Form>
      <Bar forms={['form']} />
    </div>
  )
}

function EmailForm(props: { submitAction?: (() => any) | undefined }) {
  return (
    <Watched submitAction={props.submitAction}>
      <Field.Root name="email" data-testid="field">
        <Field.Control defaultValue="a@b.c" data-testid="email" />
      </Field.Root>
      <button type="submit">Send</button>
    </Watched>
  )
}

describe('<SaveBar /> baseline of a Form', () => {
  const { render } = createRenderer()

  it('is the first values without a Save Bar, whatever was saved', async () => {
    await render(
      <Form data-testid="form" submitAction={() => Promise.resolve()}>
        <Field.Root name="email" data-testid="field">
          <Field.Control defaultValue="a@b.c" data-testid="email" />
        </Field.Root>
        <button type="submit">Send</button>
      </Form>,
    )
    await type('new')
    send()
    await settle()
    expect(isDirty('field')).toBe(true)
    await type('newer')
    await reset()
    expect(email().value).toBe('a@b.c')
  })

  it('is the saved values after a `submitAction` that succeeded', async () => {
    await render(<EmailForm submitAction={() => Promise.resolve()} />)
    await type('new')
    expect(isDirty('field')).toBe(true)
    send()
    await settle()
    expect(isDirty('field')).toBe(false)
    await type('a@b.c')
    expect(isDirty('field')).toBe(true)
    await type('new')
    expect(isDirty('field')).toBe(false)
  })

  it('leaves a value changed while the action ran dirty', async () => {
    let resolve!: () => void
    const run = new Promise<void>((done) => {
      resolve = done
    })
    await render(<EmailForm submitAction={() => run} />)
    await type('sent')
    send()
    await settle()
    await type('newer')
    resolve()
    await settle()
    expect(isDirty('field')).toBe(true)
    await type('sent')
    expect(isDirty('field')).toBe(false)
  })

  it('stays after returned errors', async () => {
    await render(<EmailForm submitAction={async () => ({ errors: { email: 'Taken' } })} />)
    await type('new')
    send()
    await settle()
    expect(isDirty('field')).toBe(true)
  })

  it('comes back on a reset, with the field clean', async () => {
    await render(<EmailForm />)
    await type('new')
    expect(isDirty('field')).toBe(true)
    await reset()
    expect(email().value).toBe('a@b.c')
    expect(isDirty('field')).toBe(false)
  })

  it('is what every control goes back to on a reset, before a save and after it', async () => {
    await render(
      <Watched submitAction={() => Promise.resolve()}>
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
      </Watched>,
    )
    const change = async () => {
      await type('new')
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
    await type('other')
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
      <Watched>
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
      </Watched>,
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
      <Watched>
        <Combobox.Root name="city" items={['Ankara', 'Izmir']} defaultValue="Ankara">
          <Combobox.Input data-testid="city" />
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
      </Watched>,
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

  it('leaves a controlled value to the app, before a save and after it', async () => {
    const onCheckedChange = vi.fn()
    function App() {
      const [checked, setChecked] = React.useState(false)
      return (
        <Watched submitAction={() => Promise.resolve()}>
          <Field.Root name="news">
            <Switch.Root
              value="yes"
              data-testid="news"
              checked={checked}
              onCheckedChange={(next: boolean) => {
                onCheckedChange(next)
                setChecked(next)
              }}
            />
          </Field.Root>
          <button type="submit">Send</button>
        </Watched>
      )
    }
    await render(<App />)
    const toggle = async () => {
      fireEvent.click(screen.getByTestId('news'))
      await settle()
    }
    await toggle()
    send()
    await settle()
    await toggle()
    expect(values()).toEqual({})
    onCheckedChange.mockClear()
    await reset()
    expect(onCheckedChange).not.toHaveBeenCalled()
    expect(screen.getByTestId('news')).not.toHaveAttribute('data-checked')
  })

  it('leaves the errors the app gives, and clears the ones its action returned', async () => {
    const messages = () =>
      ['email-error', 'news-error', 'plan-error'].flatMap((id) => {
        const error = screen.queryByTestId(id)
        return error && !error.hidden ? [error.textContent] : []
      })
    function App() {
      const [errors, setErrors] = React.useState<Record<string, string>>({})
      return (
        <Watched errors={errors} submitAction={async () => ({ errors: { email: 'Returned' } })}>
          <Field.Root name="email">
            <Field.Control defaultValue="a@b.c" data-testid="email" />
            <Field.Error data-testid="email-error" />
          </Field.Root>
          <Field.Root name="news">
            <Switch.Root value="yes" data-testid="news" />
            <Field.Error data-testid="news-error" />
          </Field.Root>
          <Field.Root name="plan">
            <RadioGroup defaultValue="free">
              <Radio.Root value="free" />
              <Radio.Root value="paid" data-testid="paid" />
            </RadioGroup>
            <Field.Error data-testid="plan-error" />
          </Field.Root>
          <button type="submit">Send</button>
          <button
            type="button"
            onClick={() => setErrors({ email: 'Taken', news: 'Closed', plan: 'Sold out' })}
          >
            Answer
          </button>
        </Watched>
      )
    }
    await render(<App />)
    await type('new')
    fireEvent.click(screen.getByTestId('news'))
    fireEvent.click(screen.getByTestId('paid'))
    await settle()
    fireEvent.click(screen.getByRole('button', { name: 'Answer' }))
    await settle()
    expect(messages()).toEqual(['Taken', 'Closed', 'Sold out'])
    await reset()
    expect(values()).toEqual({ email: 'a@b.c', plan: 'free' })
    expect(messages()).toEqual(['Taken', 'Closed', 'Sold out'])
    await type('newer')
    fireEvent.click(screen.getByTestId('news'))
    fireEvent.click(screen.getByTestId('paid'))
    await settle()
    expect(messages()).toEqual([])
    send()
    await settle()
    expect(messages()).toEqual(['Returned'])
    await reset()
    expect(messages()).toEqual([])
  })

  it('puts a control with a change action back without calling the action', async () => {
    const checkedChangeAction = vi.fn(() => Promise.resolve())
    await render(
      <Watched>
        <Switch.Root
          name="news"
          value="yes"
          data-testid="news"
          checkedChangeAction={checkedChangeAction}
        />
      </Watched>,
    )
    fireEvent.click(screen.getByTestId('news'))
    await settle()
    expect(checkedChangeAction).toHaveBeenCalledTimes(1)
    expect(values()).toEqual({ news: 'yes' })
    await reset()
    expect(values()).toEqual({})
    expect(checkedChangeAction).toHaveBeenCalledTimes(1)
  })

  it.each([
    { name: 'succeeds', isSaved: true },
    { name: 'fails', isSaved: false },
  ])(
    'takes a control back once a change action that still runs $name',
    async ({ isSaved }: { isSaved: boolean }) => {
      let finish!: () => void
      const onActionError = vi.fn()
      const checkedChangeAction = vi.fn(
        () =>
          new Promise<void>((resolve, reject) => {
            finish = isSaved ? resolve : () => reject(new Error('late'))
          }),
      )
      await render(
        <Watched>
          <Switch.Root
            name="news"
            value="yes"
            data-testid="news"
            onActionError={onActionError}
            checkedChangeAction={checkedChangeAction}
          />
        </Watched>,
      )
      fireEvent.click(screen.getByTestId('news'))
      await settle()
      await reset()
      expect(screen.getByTestId('news')).toHaveAttribute('data-pending')
      finish()
      await settle()
      expect(screen.getByTestId('news')).not.toHaveAttribute('data-pending')
      expect(values()).toEqual({})
      expect(checkedChangeAction).toHaveBeenCalledTimes(1)
      expect(onActionError).toHaveBeenCalledTimes(isSaved ? 0 : 1)
    },
  )

  it('is what a control goes back to that was added after the Save Bar', async () => {
    function App() {
      const [isAdded, setAdded] = React.useState(false)
      return (
        <Watched>
          <button type="button" onClick={() => setAdded(true)}>
            Add
          </button>
          {isAdded && <Switch.Root name="news" value="yes" defaultChecked data-testid="news" />}
        </Watched>
      )
    }
    await render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Add' }))
    await settle()
    fireEvent.click(screen.getByTestId('news'))
    await settle()
    expect(values()).toEqual({})
    await reset()
    expect(values()).toEqual({ news: 'yes' })
  })

  it('is gone with the Save Bar', async () => {
    function App() {
      const [isWatched, setWatched] = React.useState(true)
      return (
        <div>
          <Form id="form" data-testid="form">
            <NumberField.Root name="count" defaultValue={1}>
              <NumberField.Input aria-label="Count" />
            </NumberField.Root>
          </Form>
          <button type="button" onClick={() => setWatched(false)}>
            Remove
          </button>
          {isWatched && <Bar forms={['form']} />}
        </div>
      )
    }
    await render(<App />)
    const count = () => screen.getByRole<HTMLInputElement>('textbox', { name: 'Count' })
    const change = async (value: string) => {
      fireEvent.change(count(), { target: { value } })
      await settle()
    }
    await change('5')
    await reset()
    expect(values()).toEqual({ count: '1' })
    fireEvent.click(screen.getByRole('button', { name: 'Remove' }))
    await settle()
    await change('5')
    await reset()
    fireEvent.blur(count())
    await settle()
    expect(values()).toEqual({ count: '5' })
  })

  it('keeps what was changed right after the reset', async () => {
    await render(
      <Watched submitAction={() => Promise.resolve()}>
        <Field.Root name="email">
          <Field.Control defaultValue="a@b.c" data-testid="email" />
        </Field.Root>
        <Field.Root name="news">
          <Switch.Root value="yes" data-testid="news" />
        </Field.Root>
        <button type="submit">Send</button>
      </Watched>,
    )
    await type('saved')
    send()
    await settle()
    await type('edited')
    await act(async () => {
      form().reset()
      fireEvent.change(email(), { target: { value: 'next record' } })
      fireEvent.click(screen.getByTestId('news'))
    })
    await settle()
    expect(values()).toEqual({ email: 'next record', news: 'yes' })
  })

  it('does not put a file back, and puts back the controls after it', async () => {
    const { user } = await render(
      <Watched submitAction={() => Promise.resolve()}>
        <Field.Root name="photo">
          <Field.Control type="file" data-testid="photo" />
        </Field.Root>
        <Field.Root name="email">
          <Field.Control defaultValue="a@b.c" data-testid="email" />
        </Field.Root>
        <button type="submit">Send</button>
      </Watched>,
    )
    const onError = vi.fn((event: Event) => event.preventDefault())
    window.addEventListener('error', onError)
    const photo = screen.getByTestId<HTMLInputElement>('photo')
    const file = new File(['x'], 'photo.png')
    if (typeof DataTransfer === 'function') {
      const data = new DataTransfer()
      data.items.add(file)
      photo.files = data.files
      fireEvent.change(photo)
    } else await user.upload(photo, file)
    await type('saved')
    send()
    await settle()
    await type('edited')
    await reset()
    window.removeEventListener('error', onError)
    expect(onError).not.toHaveBeenCalled()
    expect(email().value).toBe('saved')
  })

  it('takes a control that was not sent back to its default', async () => {
    const submitAction = vi.fn((_: object) => Promise.resolve())
    await render(
      <Watched submitAction={submitAction}>
        <Field.Root name="email">
          <Field.Control defaultValue="a@b.c" data-testid="email" />
        </Field.Root>
        <Switch.Root name="news" value="yes" data-testid="news" />
        <button type="submit">Send</button>
      </Watched>,
    )
    await type('saved')
    fireEvent.click(screen.getByTestId('news'))
    await settle()
    expect(values()).toEqual({ email: 'saved', news: 'yes' })
    send()
    await settle()
    expect(submitAction.mock.calls[0][0]).toEqual({ email: 'saved' })
    await reset()
    expect(values()).toEqual({ email: 'saved' })
  })
})
