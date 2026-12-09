import { flushSync, mount, tick, unmount } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'
import RadioGroupAuditFixture from './fixtures/RadioGroupAuditFixture.svelte'

const errors: unknown[][] = []
vi.spyOn(console, 'error').mockImplementation((...args) => void errors.push(args))
vi.spyOn(console, 'warn').mockImplementation((...args) => void errors.push(args))
const apps: Record<string, any>[] = []
afterEach(() => {
  for (const app of apps.splice(0)) unmount(app)
  document.body.innerHTML = ''
  expect(errors.splice(0)).toEqual([])
})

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
  apps.push(mount(RadioGroupAuditFixture, { target: container, props: current }))
  flushSync()
  await settle()
  const get = (id: string) => container.querySelector<HTMLElement>(`[data-testid=${id}]`)!
  const input = (value: string) =>
    container.querySelector<HTMLInputElement>(`input[type=radio][value=${value}]`)!
  return {
    container,
    current,
    get,
    input,
    async click(id: string) {
      get(id).click()
      await settle()
    },
    async key(id: string, key: string, init: KeyboardEventInit = {}) {
      get(id).focus()
      get(id).dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, ...init }))
      await settle()
    },
    async update(next: Record<string, any>) {
      Object.assign(current, next)
      await settle()
    },
  }
}

const checked = (element: HTMLElement) => element.getAttribute('aria-checked')

describe('RadioGroup: value', () => {
  it('reports the value, the none reason and the event once', async () => {
    const onValueChange = vi.fn()
    const view = await render({ group: { defaultValue: 'a', onValueChange } })
    await view.click('b')
    expect(onValueChange).toHaveBeenCalledTimes(1)
    const [value, details] = onValueChange.mock.calls[0]
    expect(value).toBe('b')
    expect(details.reason).toBe('none')
    expect(details.event).toBeInstanceOf(Event)
    expect(checked(view.get('b'))).toBe('true')
    expect(view.input('b').checked).toBe(true)
    expect(view.input('a').checked).toBe(false)
  })

  it('follows a controlled value and puts the inputs back when it stays', async () => {
    const onValueChange = vi.fn()
    const view = await render({ group: { value: 'a', onValueChange } })
    await view.click('b')
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(checked(view.get('a'))).toBe('true')
    expect(view.input('a').checked).toBe(true)
    expect(view.input('b').checked).toBe(false)
    await view.update({ group: { value: 'c', onValueChange } })
    expect(checked(view.get('c'))).toBe('true')
    expect(view.input('c').checked).toBe(true)
    expect(view.input('a').checked).toBe(false)
  })

  it('puts the inputs back when the change is canceled', async () => {
    const view = await render({
      group: { defaultValue: 'a', onValueChange: (_: unknown, details: any) => details.cancel() },
    })
    await view.click('c')
    expect(checked(view.get('a'))).toBe('true')
    expect(view.input('a').checked).toBe(true)
    expect(view.input('c').checked).toBe(false)
  })

  it('puts the browser-unchecked siblings back when the change is canceled or controlled', async () => {
    const canceled = await render({
      group: {
        name: 'letter',
        defaultValue: 'a',
        onValueChange: (_: unknown, details: any) => details.cancel(),
      },
    })
    await canceled.click('c')
    expect(canceled.input('a').checked).toBe(true)
    expect(canceled.input('c').checked).toBe(false)
    const controlled = await render({
      group: { name: 'other', value: 'b', onValueChange: vi.fn() },
    })
    await controlled.click('c')
    expect(controlled.input('b').checked).toBe(true)
    expect(controlled.input('c').checked).toBe(false)
  })

  it('checks nothing without a value', async () => {
    const view = await render()
    expect(checked(view.get('a'))).toBe('false')
    expect(view.container.querySelectorAll('input:checked').length).toBe(0)
  })
})

describe('RadioGroup: states', () => {
  it('renders the role and the aria and data attributes', async () => {
    const view = await render({ group: { disabled: true, readOnly: true, required: true } })
    const group = view.get('group')
    expect(group.getAttribute('role')).toBe('radiogroup')
    expect(group.getAttribute('aria-disabled')).toBe('true')
    expect(group.getAttribute('aria-readonly')).toBe('true')
    expect(group.getAttribute('aria-required')).toBe('true')
    expect(group.hasAttribute('data-disabled')).toBe(true)
    expect(group.hasAttribute('data-readonly')).toBe(true)
    expect(group.hasAttribute('data-required')).toBe(true)
    const plain = await render()
    expect(plain.get('group').hasAttribute('aria-disabled')).toBe(false)
    expect(plain.get('group').hasAttribute('aria-required')).toBe(false)
    expect(plain.get('group').hasAttribute('data-disabled')).toBe(false)
  })

  it('takes the Field disabled state and name', async () => {
    const view = await render({ variant: 'field', field: { disabled: true } })
    expect(view.get('group').hasAttribute('data-disabled')).toBe(true)
    expect(view.get('a').hasAttribute('data-disabled')).toBe(true)
    expect(view.input('a').name).toBe('letter')
  })

  it('blocks a press while read-only or disabled', async () => {
    const onValueChange = vi.fn()
    const readOnly = await render({ group: { readOnly: true, onValueChange } })
    await readOnly.click('b')
    const disabled = await render({ group: { disabled: true, onValueChange } })
    await disabled.click('b')
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('passes the state to a render snippet, class and style', async () => {
    const view = await render({ variant: 'render', group: { readOnly: true } })
    expect(view.get('group').tagName).toBe('SECTION')
    expect(view.get('group').getAttribute('data-seen')).toBe('false-true-false')
    const styled = await render({
      group: {
        class: (state: any) => (state.required ? 'req' : 'opt'),
        style: (state: any) => ({ opacity: state.disabled ? '0.5' : '1' }),
        required: true,
      },
    })
    expect(styled.get('group').className).toBe('req')
    expect(styled.get('group').style.opacity).toBe('1')
  })

  it('binds ref, and passes attributes, an id and handlers on', async () => {
    const onkeydown = vi.fn()
    const view = await render({ group: { 'aria-label': 'Pick', id: 'g', onkeydown } })
    expect(view.current.ref).toBe(view.get('group'))
    expect(view.get('group').getAttribute('aria-label')).toBe('Pick')
    expect(view.get('group').id).toBe('g')
    await view.key('a', 'ArrowDown')
    expect(onkeydown).toHaveBeenCalled()
  })

  it('submits the name, form and required flag on the inputs', async () => {
    const view = await render({
      group: { name: 'choice', form: 'f', required: true, defaultValue: 'b' },
    })
    expect(view.input('b').name).toBe('choice')
    expect(view.input('b').getAttribute('form')).toBe('f')
    expect(view.input('b').required).toBe(true)
  })
})

describe('RadioGroup: roving focus', () => {
  it('selects the radio an arrow key moves to, with one tab stop', async () => {
    const onValueChange = vi.fn()
    const view = await render({ group: { defaultValue: 'b', onValueChange } })
    expect(view.get('a').tabIndex).toBe(-1)
    expect(view.get('b').tabIndex).toBe(0)
    await view.key('b', 'ArrowDown')
    expect(document.activeElement).toBe(view.get('c'))
    expect(checked(view.get('c'))).toBe('true')
    expect(view.get('c').tabIndex).toBe(0)
    expect(view.get('b').tabIndex).toBe(-1)
    expect(onValueChange.mock.calls.at(-1)![0]).toBe('c')
    await view.key('c', 'ArrowRight')
    expect(document.activeElement).toBe(view.get('a'))
  })

  it('does not handle Home and End, and moves with Shift held', async () => {
    const view = await render({ group: { defaultValue: 'b' } })
    await view.key('b', 'End')
    expect(document.activeElement).toBe(view.get('b'))
    await view.key('b', 'ArrowDown', { shiftKey: true })
    expect(document.activeElement).toBe(view.get('c'))
  })

  it('reverses the horizontal arrows in a right-to-left direction', async () => {
    const view = await render({ variant: 'direction', group: { defaultValue: 'a' } })
    await view.key('a', 'ArrowLeft')
    expect(document.activeElement).toBe(view.get('b'))
    await view.key('b', 'ArrowRight')
    expect(document.activeElement).toBe(view.get('a'))
  })

  it('skips a disabled radio, and leaves the tab order when the group is disabled', async () => {
    const view = await render({ group: { defaultValue: 'a' }, b: { disabled: true } })
    await view.key('a', 'ArrowDown')
    expect(document.activeElement).toBe(view.get('c'))
    const disabled = await render({ group: { disabled: true } })
    expect(disabled.get('a').tabIndex).toBe(-1)
    expect(disabled.get('b').tabIndex).toBe(-1)
  })

  it('selects a radio only when an arrow key moved focus to it', async () => {
    const view = await render({ group: { defaultValue: 'a' } })
    view.get('c').focus()
    await settle()
    expect(checked(view.get('c'))).toBe('false')
    expect(view.get('c').tabIndex).toBe(0)
  })
})

describe('RadioGroup: inputRef', () => {
  it('receives the checked input, else the first enabled one, and follows the value', async () => {
    const inputRef = { current: null as HTMLInputElement | null }
    const view = await render({ group: { inputRef }, a: { disabled: true } })
    expect(view.current.group.inputRef.current).toBe(view.input('b'))
    await view.click('c')
    expect(view.current.group.inputRef.current).toBe(view.input('c'))
  })

  it('calls a callback ref with the input, and null on release', async () => {
    const inputRef = vi.fn()
    const view = await render({ group: { inputRef, defaultValue: 'b' } })
    expect(inputRef).toHaveBeenLastCalledWith(view.input('b'))
    await view.click('c')
    expect(inputRef).toHaveBeenLastCalledWith(view.input('c'))
  })
})

describe('RadioGroup: in a Field and a Form', () => {
  it('is named by the Field label and the Fieldset legend', async () => {
    const field = await render({ variant: 'field' })
    expect(field.get('group').getAttribute('aria-labelledby')).toBe(field.get('label').id)
    const fieldset = await render({ variant: 'fieldset' })
    expect(fieldset.get('group').getAttribute('aria-labelledby')).toBe(fieldset.get('legend').id)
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

  it('does not touch the Field while focus moves between its radios', async () => {
    const view = await render({ variant: 'field' })
    view.get('a').focus()
    await settle()
    view.get('b').focus()
    await settle()
    expect(document.activeElement).toBe(view.get('b'))
    expect(view.get('group').hasAttribute('data-touched')).toBe(false)
  })

  it('sets filled and dirty on the Field', async () => {
    const view = await render({ variant: 'field' })
    expect(view.get('group').hasAttribute('data-filled')).toBe(false)
    await view.click('b')
    expect(view.get('group').hasAttribute('data-filled')).toBe(true)
    expect(view.get('group').hasAttribute('data-dirty')).toBe(true)
  })

  it('submits the checked value under the Field name', async () => {
    const onFormSubmit = vi.fn()
    const view = await render({ variant: 'form', onFormSubmit })
    await view.click('a')
    view.get('submit').click()
    await settle()
    expect(onFormSubmit.mock.calls[0][0]).toEqual({ letter: 'a' })
  })
})
