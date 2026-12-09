import { flushSync, mount, tick, unmount } from 'svelte'
import { fireEvent } from '@testing-library/dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import ColorSwatchPickerAuditFixture from './fixtures/ColorSwatchPickerAuditFixture.svelte'

const errors: unknown[][] = []
vi.spyOn(console, 'error').mockImplementation((...args) => void errors.push(args))
vi.spyOn(console, 'warn').mockImplementation((...args) => void errors.push(args))
const apps: Record<string, any>[] = []
afterEach(() => {
  for (const app of apps.splice(0)) unmount(app)
  document.body.innerHTML = ''
  expect(errors.splice(0)).toEqual([])
})

class InputRef {
  current: HTMLInputElement | null = null
}

async function settle() {
  await tick()
  await tick()
  await new Promise((resolve) => setTimeout(resolve, 0))
  await tick()
}

async function render(props: Record<string, any> = {}) {
  const container = document.createElement('div')
  document.body.append(container)
  const current = $state<Record<string, any>>({ ref: null, ...props })
  apps.push(mount(ColorSwatchPickerAuditFixture, { target: container, props: current }))
  flushSync()
  await settle()
  const get = (id: string) => container.querySelector<HTMLElement>(`[data-testid=${id}]`)!
  return {
    container,
    current,
    get,
    hidden: () => container.querySelector<HTMLInputElement>('input')!,
    async click(id: string) {
      get(id).click()
      await settle()
    },
    async key(id: string, key: string, init: KeyboardEventInit = {}) {
      get(id).focus()
      get(id).dispatchEvent(
        new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init }),
      )
      await settle()
    },
    async update(next: Record<string, any>) {
      Object.assign(current, next)
      await settle()
    },
  }
}

const checked = (element: HTMLElement) => element.getAttribute('aria-checked')

describe('ColorSwatchPicker: structure', () => {
  it('renders a radio group of radios named by their color, with --color', async () => {
    const view = await render({ group: { defaultValue: '#00ff00' } })
    const group = view.get('group')
    expect(group.tagName).toBe('DIV')
    expect(group.getAttribute('role')).toBe('radiogroup')
    for (const id of ['a', 'b', 'c']) {
      const item = view.get(id)
      expect(item.tagName).toBe('SPAN')
      expect(item.getAttribute('role')).toBe('radio')
      expect(item.getAttribute('aria-label')).toBeTruthy()
      expect(item.style.getPropertyValue('--color')).not.toBe('')
    }
    expect(checked(view.get('b'))).toBe('true')
    expect(view.get('b').hasAttribute('data-checked')).toBe(true)
    expect(view.get('a').hasAttribute('data-unchecked')).toBe(true)
    expect(view.get('b').tabIndex).toBe(0)
    expect(view.get('a').tabIndex).toBe(-1)
  })

  it('checks nothing without a value, and gives the first item the tab stop', async () => {
    const view = await render()
    expect(['a', 'b', 'c'].map((id) => checked(view.get(id)))).toEqual(['false', 'false', 'false'])
    expect(view.get('a').tabIndex).toBe(0)
  })

  it('renders a native button when nativeButton, and names an item by its aria-label', async () => {
    const view = await render({ a: { nativeButton: true, 'aria-label': 'Red' } })
    expect(view.get('a').tagName).toBe('BUTTON')
    expect(view.get('a').getAttribute('type')).toBe('button')
    expect(view.get('a').getAttribute('aria-label')).toBe('Red')
    const labelledby = await render({ a: { 'aria-labelledby': 'someone' } })
    expect(labelledby.get('a').getAttribute('aria-labelledby')).toBe('someone')
    expect(labelledby.get('a').hasAttribute('aria-label')).toBe(false)
  })

  it('names the items by getColorName, labels and locale', async () => {
    const named = await render({ group: { getColorName: (color: any) => `c${color.alpha ?? 1}` } })
    expect(named.get('a').getAttribute('aria-label')).toMatch(/^c/)
    const labels = await render({ group: { labels: { colorRed: 'Rouge' } } })
    expect(labels.get('a').getAttribute('aria-label')).toContain('Rouge')
  })

  it('renders the group state attributes', async () => {
    const view = await render({ group: { disabled: true, readOnly: true, required: true } })
    const group = view.get('group')
    expect(group.getAttribute('aria-disabled')).toBe('true')
    expect(group.getAttribute('aria-readonly')).toBe('true')
    expect(group.getAttribute('aria-required')).toBe('true')
    expect(group.hasAttribute('data-disabled')).toBe(true)
    expect(group.hasAttribute('data-readonly')).toBe(true)
    expect(group.hasAttribute('data-required')).toBe(true)
    expect(view.get('a').hasAttribute('data-disabled')).toBe(true)
    expect(view.get('a').getAttribute('aria-disabled')).toBe('true')
  })
})

describe('ColorSwatchPicker: value', () => {
  it('reports the value, the item-press reason and the event once', async () => {
    const onValueChange = vi.fn()
    const view = await render({ group: { defaultValue: '#ff0000', onValueChange } })
    await view.click('b')
    expect(onValueChange).toHaveBeenCalledTimes(1)
    const [value, details] = onValueChange.mock.calls[0]
    expect(value).toBe('#00ff00')
    expect(details.reason).toBe('item-press')
    expect(details.event).toBeInstanceOf(Event)
    expect(checked(view.get('b'))).toBe('true')
    expect(view.hidden().value).toBe('#00ff00')
  })

  it('follows a controlled value, and stays when the parent does not accept', async () => {
    const onValueChange = vi.fn()
    const view = await render({ group: { value: '#ff0000', onValueChange } })
    await view.click('b')
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(checked(view.get('a'))).toBe('true')
    await view.update({ group: { value: '#0000ff', onValueChange } })
    expect(checked(view.get('c'))).toBe('true')
  })

  it('checks an item by parsed equality', async () => {
    const view = await render({ group: { value: 'rgb(0 255 0)' } })
    expect(checked(view.get('b'))).toBe('true')
  })

  it('does not change when canceled, read-only or disabled', async () => {
    const canceled = await render({
      group: {
        defaultValue: '#ff0000',
        onValueChange: (_: unknown, details: any) => details.cancel(),
      },
    })
    await canceled.click('c')
    expect(checked(canceled.get('a'))).toBe('true')
    const onValueChange = vi.fn()
    const readOnly = await render({ group: { readOnly: true, onValueChange } })
    await readOnly.click('b')
    const disabled = await render({ group: { disabled: true, onValueChange } })
    await disabled.click('b')
    const item = await render({ group: { onValueChange }, b: { disabled: true } })
    await item.click('b')
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('follows an autofill of the hidden input, with the none reason', async () => {
    const onValueChange = vi.fn()
    const view = await render({ group: { name: 'accent', onValueChange } })
    const input = view.hidden()
    input.value = '#0000ff'
    fireEvent.input(input)
    await settle()
    expect(onValueChange.mock.calls[0][0]).toBe('#0000ff')
    expect(onValueChange.mock.calls[0][1].reason).toBe('none')
  })
})

describe('ColorSwatchPicker: roving focus', () => {
  it('checks the item an arrow key moves to, with one tab stop', async () => {
    const onValueChange = vi.fn()
    const view = await render({ group: { defaultValue: '#00ff00', onValueChange } })
    await view.key('b', 'ArrowRight')
    expect(document.activeElement).toBe(view.get('c'))
    expect(checked(view.get('c'))).toBe('true')
    expect(view.get('c').tabIndex).toBe(0)
    expect(view.get('b').tabIndex).toBe(-1)
    expect(onValueChange.mock.calls.at(-1)![1].reason).toBe('keyboard')
    await view.key('c', 'ArrowDown')
    expect(document.activeElement).toBe(view.get('a'))
  })

  it('does not wrap when loopFocus is false, and skips a disabled item', async () => {
    const view = await render({ group: { defaultValue: '#0000ff', loopFocus: false } })
    await view.key('c', 'ArrowRight')
    expect(document.activeElement).toBe(view.get('c'))
    const skip = await render({ group: { defaultValue: '#ff0000' }, b: { disabled: true } })
    await skip.key('a', 'ArrowRight')
    expect(document.activeElement).toBe(skip.get('c'))
  })

  it('reverses the horizontal arrows in a right-to-left direction', async () => {
    const view = await render({ variant: 'direction', group: { defaultValue: '#ff0000' } })
    await view.key('a', 'ArrowLeft')
    expect(document.activeElement).toBe(view.get('b'))
  })
})

describe('ColorSwatchPicker: parts', () => {
  it('binds ref, and passes attributes, an id and handlers on', async () => {
    const onkeydown = vi.fn()
    const onClick = vi.fn()
    const view = await render({
      group: { 'aria-label': 'Accent', id: 'g', onkeydown },
      a: { onClick },
    })
    expect(view.current.ref).toBe(view.get('group'))
    expect(view.get('group').getAttribute('aria-label')).toBe('Accent')
    expect(view.get('group').id).toBe('g')
    await view.key('a', 'ArrowRight')
    expect(onkeydown).toHaveBeenCalled()
    await view.click('a')
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('passes the state to class and style functions, and a render snippet', async () => {
    const view = await render({
      group: {
        defaultValue: '#ff0000',
        required: true,
        class: (state: any) => (state.required ? 'req' : 'opt'),
        style: (state: any) => ({ opacity: state.disabled ? '0.5' : '1' }),
      },
      a: { class: (state: any) => (state.checked ? 'on' : 'off') },
    })
    expect(view.get('group').className).toBe('req')
    expect(view.get('group').style.opacity).toBe('1')
    expect(view.get('a').className).toBe('on')
    const rendered = await render({ renderPart: 'item', group: { defaultValue: '#ff0000' } })
    expect(rendered.get('a').tagName).toBe('I')
    expect(rendered.get('a').getAttribute('data-rendered')).toBe('true')
    const root = await render({ renderPart: 'root', group: { disabled: true } })
    expect(root.get('group').tagName).toBe('I')
    expect(root.get('group').getAttribute('role')).toBe('radiogroup')
  })

  it('throws an Item outside a Root', async () => {
    const container = document.createElement('div')
    document.body.append(container)
    expect(() =>
      mount(ColorSwatchPickerAuditFixture, { target: container, props: { variant: 'orphan' } }),
    ).toThrow(/ColorSwatchPickerRootContext is missing/)
  })
})

describe('ColorSwatchPicker: inputRef', () => {
  it('receives the hidden input, and calls a callback ref with it', async () => {
    const inputRef = new InputRef()
    const view = await render({ group: { inputRef, name: 'accent' } })
    expect(inputRef.current).toBe(view.hidden())
    const callback = vi.fn()
    const other = await render({ group: { inputRef: callback } })
    expect(callback).toHaveBeenLastCalledWith(other.hidden())
  })

  it('submits the name, form and required flag on the hidden input', async () => {
    const view = await render({
      group: { name: 'accent', form: 'f', required: true, defaultValue: '#00ff00' },
    })
    const input = view.hidden()
    expect(input.name).toBe('accent')
    expect(input.getAttribute('form')).toBe('f')
    expect(input.required).toBe(true)
    expect(input.getAttribute('aria-hidden')).toBe('true')
  })
})

describe('ColorSwatchPicker: in a Field, a Form and a ColorPicker', () => {
  it('is named by the Field label and the Fieldset legend', async () => {
    const field = await render({ variant: 'field' })
    expect(field.get('group').getAttribute('aria-labelledby')).toBe(field.get('label').id)
    const fieldset = await render({ variant: 'fieldset' })
    expect(fieldset.get('group').getAttribute('aria-labelledby')).toBe(fieldset.get('legend').id)
  })

  it('takes the Field name and disabled state, and describes the input', async () => {
    const view = await render({ variant: 'field', field: { disabled: true } })
    expect(view.hidden().name).toBe('accent')
    expect(view.get('group').hasAttribute('data-disabled')).toBe(true)
    expect(view.get('a').hasAttribute('data-disabled')).toBe(true)
    expect(view.hidden().getAttribute('aria-describedby')).toBe(view.get('description').id)
  })

  it('touches the Field when focus leaves the group, and validates on blur', async () => {
    const view = await render({
      variant: 'field',
      field: {
        validationMode: 'onBlur',
        validate: (value: unknown) => (value ? null : 'Required'),
      },
    })
    view.get('a').focus()
    await settle()
    expect(view.get('group').hasAttribute('data-touched')).toBe(false)
    view.get('outside').focus()
    await settle()
    expect(view.get('group').hasAttribute('data-touched')).toBe(true)
    expect(view.get('group').hasAttribute('data-invalid')).toBe(true)
  })

  it('does not touch the Field while focus moves between its items', async () => {
    const view = await render({ variant: 'field' })
    view.get('a').focus()
    await settle()
    view.get('b').focus()
    await settle()
    expect(view.get('group').hasAttribute('data-touched')).toBe(false)
  })

  it('sets filled and dirty on the Field, and submits the value under its name', async () => {
    const onFormSubmit = vi.fn()
    const field = await render({ variant: 'field' })
    expect(field.get('group').hasAttribute('data-filled')).toBe(false)
    await field.click('b')
    expect(field.get('group').hasAttribute('data-filled')).toBe(true)
    expect(field.get('group').hasAttribute('data-dirty')).toBe(true)
    const form = await render({ variant: 'form', onFormSubmit })
    await form.click('a')
    form.get('submit').click()
    await settle()
    expect(onFormSubmit.mock.calls[0][0]).toEqual({ accent: '#ff0000' })
  })

  it('reads and sets the color of a ColorPicker.Root, and renders no hidden input', async () => {
    const view = await render({ variant: 'picker' })
    expect(checked(view.get('b'))).toBe('true')
    expect(view.get('group').nextElementSibling?.tagName).not.toBe('INPUT')
    await view.click('c')
    expect(checked(view.get('c'))).toBe('true')
    expect(checked(view.get('b'))).toBe('false')
  })
})
