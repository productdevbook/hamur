import { createSignal, flush } from 'solid-js'
import { render } from '@solidjs/testing-library'
import { Field } from '../src/field'
import { Form } from '../src/form'
import { Checkbox, CheckboxGroup } from './fixtures/idioms/checkbox-target'

const rootOf = (container: HTMLElement, index = 0) =>
  container.querySelectorAll<HTMLElement>('[role="checkbox"]')[index]
const inputOf = (container: HTMLElement, index = 0) =>
  container.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')[index]
const press = (element: HTMLElement) => {
  element.click()
  flush()
}
const submit = (container: HTMLElement) => {
  ;(container.querySelector('button[type="submit"]') as HTMLButtonElement).click()
  flush()
}

describe('Checkbox idioms', () => {
  it('ticks uncontrolled, from defaultChecked, and reports the change with its details', () => {
    const onCheckedChange = vi.fn()
    const { container } = render(() => (
      <>
        <Checkbox.Root onCheckedChange={onCheckedChange} />
        <Checkbox.Root defaultChecked />
      </>
    ))
    expect(rootOf(container, 0).getAttribute('aria-checked')).toBe('false')
    expect(rootOf(container, 1).getAttribute('aria-checked')).toBe('true')
    press(rootOf(container, 0))
    expect(rootOf(container, 0).getAttribute('aria-checked')).toBe('true')
    expect(rootOf(container, 0).hasAttribute('data-checked')).toBe(true)
    expect(inputOf(container, 0).checked).toBe(true)
    expect(onCheckedChange).toHaveBeenCalledTimes(1)
    const [checked, details] = onCheckedChange.mock.lastCall!
    expect(checked).toBe(true)
    expect(details.reason).toBe('none')
    expect(details.event).toBeInstanceOf(Event)
  })

  it('keeps the state when the change is canceled', () => {
    const { container } = render(() => (
      <Checkbox.Root onCheckedChange={(_, details) => details.cancel()} />
    ))
    press(rootOf(container))
    expect(rootOf(container).getAttribute('aria-checked')).toBe('false')
    expect(inputOf(container).checked).toBe(false)
  })

  it('follows a controlled checked and does not change by a press', () => {
    const [checked, setChecked] = createSignal(false)
    const { container } = render(() => <Checkbox.Root checked={checked()} />)
    press(rootOf(container))
    expect(rootOf(container).getAttribute('aria-checked')).toBe('false')
    expect(inputOf(container).checked).toBe(false)
    setChecked(true)
    flush()
    expect(rootOf(container).getAttribute('aria-checked')).toBe('true')
    expect(inputOf(container).checked).toBe(true)
  })

  it('is mixed while indeterminate', () => {
    const [indeterminate, setIndeterminate] = createSignal(true)
    const { container } = render(() => (
      <Checkbox.Root indeterminate={indeterminate()}>
        <Checkbox.Indicator data-testid="indicator" />
      </Checkbox.Root>
    ))
    expect(rootOf(container).getAttribute('aria-checked')).toBe('mixed')
    expect(rootOf(container).hasAttribute('data-indeterminate')).toBe(true)
    expect(inputOf(container).indeterminate).toBe(true)
    expect(container.querySelector('[data-testid="indicator"]')).not.toBe(null)
    press(rootOf(container))
    expect(inputOf(container).indeterminate).toBe(true)
    setIndeterminate(false)
    flush()
    expect(inputOf(container).indeterminate).toBe(false)
    expect(rootOf(container).getAttribute('aria-checked')).toBe('true')
  })

  it('exposes disabled, readOnly and required, and ignores a press while disabled or read-only', () => {
    const onCheckedChange = vi.fn()
    const { container } = render(() => (
      <>
        <Checkbox.Root disabled onCheckedChange={onCheckedChange} />
        <Checkbox.Root readOnly onCheckedChange={onCheckedChange} />
        <Checkbox.Root required />
      </>
    ))
    expect(rootOf(container, 0).getAttribute('aria-disabled')).toBe('true')
    expect(rootOf(container, 0).hasAttribute('data-disabled')).toBe(true)
    expect(inputOf(container, 0).disabled).toBe(true)
    expect(rootOf(container, 1).getAttribute('aria-readonly')).toBe('true')
    expect(rootOf(container, 1).hasAttribute('data-readonly')).toBe(true)
    expect(rootOf(container, 2).getAttribute('aria-required')).toBe('true')
    expect(inputOf(container, 2).required).toBe(true)
    press(rootOf(container, 0))
    press(rootOf(container, 1))
    expect(onCheckedChange).not.toHaveBeenCalled()
    expect(rootOf(container, 1).getAttribute('aria-checked')).toBe('false')
  })

  it('submits name, value and uncheckedValue with a native form', () => {
    const submitted: Array<[string, string]> = []
    const { container } = render(() => (
      <form
        onSubmit={(event) => {
          event.preventDefault()
          for (const [key, value] of new FormData(event.currentTarget)) {
            submitted.push([key, String(value)])
          }
        }}
      >
        <Checkbox.Root name="a" defaultChecked />
        <Checkbox.Root name="b" value="yes" defaultChecked />
        <Checkbox.Root name="c" uncheckedValue="no" />
        <Checkbox.Root name="d" />
        <button type="submit">Submit</button>
      </form>
    ))
    submit(container)
    expect(submitted).toEqual([
      ['a', 'on'],
      ['b', 'yes'],
      ['c', 'no'],
    ])
  })

  it('associates the input with another form through form', () => {
    const { container } = render(() => (
      <>
        <form id="other" />
        <Checkbox.Root name="a" form="other" defaultChecked />
      </>
    ))
    expect(inputOf(container).getAttribute('form')).toBe('other')
    expect(inputOf(container).form?.id).toBe('other')
  })

  it('renders a non-native span with a tabindex, and a native button with nativeButton', () => {
    const { container } = render(() => (
      <>
        <Checkbox.Root />
        <Checkbox.Root nativeButton render={(props) => <button {...props} />} />
      </>
    ))
    expect(rootOf(container, 0).tagName).toBe('SPAN')
    expect(rootOf(container, 0).getAttribute('tabindex')).toBe('0')
    expect(rootOf(container, 1).tagName).toBe('BUTTON')
    expect((rootOf(container, 1) as HTMLButtonElement).type).toBe('button')
    press(rootOf(container, 1))
    expect(rootOf(container, 1).getAttribute('aria-checked')).toBe('true')
  })

  it('takes render, ref, inputRef, and class and style as functions of the state', () => {
    let root: HTMLElement | null = null
    let input: HTMLInputElement | null = null
    const { container } = render(() => (
      <Checkbox.Root
        defaultChecked
        ref={(element: HTMLElement) => {
          root = element
        }}
        inputRef={(element: HTMLInputElement | null) => {
          input = element
        }}
        className={(state) => (state.checked ? 'on' : 'off')}
        style={(state) => ({ color: state.checked ? 'red' : 'blue' })}
        render={(props) => <i {...props} data-custom="" />}
      />
    ))
    const element = container.querySelector('[role="checkbox"]') as HTMLElement
    expect(element.tagName).toBe('I')
    expect(element.hasAttribute('data-custom')).toBe(true)
    expect(root).toBe(element)
    expect(input).toBe(inputOf(container))
    expect(element.className).toBe('on')
    expect(element.style.color).toBe('red')
    press(element)
    expect(element.className).toBe('off')
    expect(element.style.color).toBe('blue')
  })

  it('submits the form with Enter and does not tick', async () => {
    const onSubmit = vi.fn((event: SubmitEvent) => event.preventDefault())
    const { container } = render(() => (
      <form onSubmit={onSubmit}>
        <Checkbox.Root name="a" />
        <button type="submit">Submit</button>
      </form>
    ))
    rootOf(container).dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }),
    )
    await Promise.resolve()
    await Promise.resolve()
    expect(onSubmit).toHaveBeenCalledTimes(1)
    expect(rootOf(container).getAttribute('aria-checked')).toBe('false')
  })

  it('shows the indicator only while ticked, or always with keepMounted', () => {
    const { container } = render(() => (
      <Checkbox.Root>
        <Checkbox.Indicator data-testid="plain" />
        <Checkbox.Indicator data-testid="kept" keepMounted />
      </Checkbox.Root>
    ))
    expect(container.querySelector('[data-testid="plain"]')).toBe(null)
    expect(container.querySelector('[data-testid="kept"]')!.hasAttribute('data-unchecked')).toBe(
      true,
    )
    press(rootOf(container))
    expect(container.querySelector('[data-testid="plain"]')!.hasAttribute('data-checked')).toBe(
      true,
    )
  })

  it('is named by a Field label, takes the Field disabled, and validates a required box', () => {
    const { container } = render(() => (
      <Form>
        <Field.Root name="terms" validationMode="onChange">
          <Field.Label>Accept</Field.Label>
          <Checkbox.Root required />
          <Field.Error match="valueMissing">Required</Field.Error>
        </Field.Root>
        <Field.Root disabled>
          <Checkbox.Root />
        </Field.Root>
      </Form>
    ))
    flush()
    const label = container.querySelector('label')!
    expect(inputOf(container, 0).id).not.toBe('')
    expect(rootOf(container, 0).getAttribute('aria-labelledby')).toBe(label.id)
    expect(rootOf(container, 1).hasAttribute('data-disabled')).toBe(true)
    press(rootOf(container, 0))
    press(rootOf(container, 0))
    expect(rootOf(container, 0).getAttribute('aria-invalid')).toBe('true')
    expect(rootOf(container, 0).hasAttribute('data-invalid')).toBe(true)
    expect(container.textContent).toContain('Required')
    press(rootOf(container, 0))
    expect(rootOf(container, 0).hasAttribute('data-invalid')).toBe(false)
    expect(rootOf(container, 0).hasAttribute('data-dirty')).toBe(true)
  })

  it('takes the disabled of its Field.Item', () => {
    const { container } = render(() => (
      <Field.Root>
        <Field.Item disabled>
          <Checkbox.Root />
        </Field.Item>
      </Field.Root>
    ))
    flush()
    expect(rootOf(container).hasAttribute('data-disabled')).toBe(true)
    expect(inputOf(container).disabled).toBe(true)
  })
})

describe('CheckboxGroup idioms', () => {
  it('follows defaultValue and reports changes with details', () => {
    const onValueChange = vi.fn()
    const { container } = render(() => (
      <CheckboxGroup defaultValue={['b']} onValueChange={onValueChange}>
        <Checkbox.Root value="a" />
        <Checkbox.Root value="b" />
      </CheckboxGroup>
    ))
    expect(rootOf(container, 0).getAttribute('aria-checked')).toBe('false')
    expect(rootOf(container, 1).getAttribute('aria-checked')).toBe('true')
    press(rootOf(container, 0))
    expect(rootOf(container, 0).getAttribute('aria-checked')).toBe('true')
    expect(onValueChange.mock.lastCall![0]).toEqual(['b', 'a'])
    expect(onValueChange.mock.lastCall![1].reason).toBe('none')
    press(rootOf(container, 1))
    expect(onValueChange.mock.lastCall![0]).toEqual(['a'])
  })

  it('follows a controlled value and a canceled change leaves it', () => {
    const [value, setValue] = createSignal<string[]>([])
    const { container } = render(() => (
      <CheckboxGroup value={value()} onValueChange={(_, details) => details.cancel()}>
        <Checkbox.Root value="a" />
      </CheckboxGroup>
    ))
    press(rootOf(container))
    expect(rootOf(container).getAttribute('aria-checked')).toBe('false')
    setValue(['a'])
    flush()
    expect(rootOf(container).getAttribute('aria-checked')).toBe('true')
  })

  it('treats a null defaultValue as empty', () => {
    const { container } = render(() => (
      <CheckboxGroup defaultValue={null as never}>
        <Checkbox.Root value="a" />
      </CheckboxGroup>
    ))
    expect(rootOf(container).getAttribute('aria-checked')).toBe('false')
  })

  it("keeps the group's value when the checkbox cancels its own change", () => {
    const onValueChange = vi.fn()
    const { container } = render(() => (
      <CheckboxGroup onValueChange={onValueChange}>
        <Checkbox.Root value="a" onCheckedChange={(_, details) => details.cancel()} />
      </CheckboxGroup>
    ))
    press(rootOf(container))
    expect(onValueChange).not.toHaveBeenCalled()
    expect(rootOf(container).getAttribute('aria-checked')).toBe('false')
  })

  it('has role group, takes disabled, and renders class and ref', () => {
    let ref: HTMLElement | null = null
    const { container } = render(() => (
      <CheckboxGroup
        disabled
        className={(state) => (state.disabled ? 'off' : 'on')}
        ref={(element: HTMLElement) => {
          ref = element
        }}
      >
        <Checkbox.Root value="a" />
      </CheckboxGroup>
    ))
    const group = container.querySelector('[role="group"]') as HTMLElement
    expect(ref).toBe(group)
    expect(group.className).toBe('off')
    expect(group.hasAttribute('data-disabled')).toBe(true)
    expect(rootOf(container).hasAttribute('data-disabled')).toBe(true)
    expect(inputOf(container).disabled).toBe(true)
  })

  it('drives a parent checkbox: mixed, aria-controls, all, none and restore', () => {
    const allValues = ['a', 'b', 'c']
    const { container } = render(() => (
      <CheckboxGroup defaultValue={['a']} allValues={allValues}>
        <Checkbox.Root parent />
        <Checkbox.Root value="a" />
        <Checkbox.Root value="b" />
        <Checkbox.Root value="c" disabled />
      </CheckboxGroup>
    ))
    flush()
    const parent = rootOf(container, 0)
    expect(parent.hasAttribute('data-parent')).toBe(true)
    expect(parent.getAttribute('aria-checked')).toBe('mixed')
    expect(parent.hasAttribute('data-indeterminate')).toBe(true)
    expect(inputOf(container, 0).indeterminate).toBe(true)
    expect(parent.getAttribute('aria-controls')?.split(' ')).toEqual(
      [1, 2, 3].map((index) => rootOf(container, index).id),
    )
    press(parent)
    expect(rootOf(container, 1).getAttribute('aria-checked')).toBe('true')
    expect(rootOf(container, 2).getAttribute('aria-checked')).toBe('true')
    expect(rootOf(container, 3).getAttribute('aria-checked')).toBe('false')
    expect(parent.getAttribute('aria-checked')).toBe('mixed')
    press(parent)
    expect(rootOf(container, 1).getAttribute('aria-checked')).toBe('false')
    expect(rootOf(container, 2).getAttribute('aria-checked')).toBe('false')
    expect(parent.getAttribute('aria-checked')).toBe('false')
    press(parent)
    expect(rootOf(container, 1).getAttribute('aria-checked')).toBe('true')
    expect(rootOf(container, 2).getAttribute('aria-checked')).toBe('false')
  })

  it('submits the checked values under the Field name and is named by the Field label', () => {
    const onFormSubmit = vi.fn()
    const { container } = render(() => (
      <Form onFormSubmit={onFormSubmit}>
        <Field.Root name="fruits">
          <Field.Label>Fruits</Field.Label>
          <CheckboxGroup defaultValue={['a']}>
            <Checkbox.Root value="a" />
            <Checkbox.Root value="b" />
          </CheckboxGroup>
        </Field.Root>
        <button type="submit">Submit</button>
      </Form>
    ))
    flush()
    const group = container.querySelector('[role="group"]') as HTMLElement
    const label = container.querySelector('label')!
    expect(group.getAttribute('aria-labelledby')).toBe(label.id)
    submit(container)
    expect(onFormSubmit.mock.lastCall![0]).toEqual({ fruits: ['a'] })
    press(rootOf(container, 1))
    expect(group.hasAttribute('data-dirty')).toBe(true)
    expect(group.hasAttribute('data-filled')).toBe(true)
    submit(container)
    expect(onFormSubmit.mock.lastCall![0]).toEqual({ fruits: ['a', 'b'] })
  })

  it('marks the group filled as the value gains an entry', () => {
    const [value, setValue] = createSignal<string[]>([])
    const { container } = render(() => (
      <Field.Root name="fruits">
        <CheckboxGroup value={value()}>
          <Checkbox.Root value="a" />
        </CheckboxGroup>
      </Field.Root>
    ))
    flush()
    const group = container.querySelector('[role="group"]') as HTMLElement
    expect(group.hasAttribute('data-filled')).toBe(false)
    setValue(['a'])
    flush()
    expect(group.hasAttribute('data-filled')).toBe(true)
  })
})
