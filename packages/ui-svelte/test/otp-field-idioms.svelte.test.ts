import { flushSync, mount, tick, unmount } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'
import OTPFieldAuditFixture from './fixtures/OTPFieldAuditFixture.svelte'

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
  const current = $state({ ...props })
  apps.push(mount(OTPFieldAuditFixture, { target: container, props: current }))
  flushSync()
  await settle()
  const get = (id: string) => container.querySelector<HTMLElement>(`[data-testid=${id}]`)
  const slot = (index: number) => get(`input-${index}`) as HTMLInputElement
  return {
    container,
    current,
    get,
    slot,
    hidden: () => container.querySelector<HTMLInputElement>('input[aria-hidden=true]')!,
    values: () => [0, 1, 2, 3].map((index) => slot(index).value).join(''),
    async update(next: Record<string, any>) {
      Object.assign(current, next)
      await settle()
    },
    async type(index: number, text: string) {
      slot(index).focus()
      slot(index).value = text
      slot(index).dispatchEvent(new Event('input', { bubbles: true, cancelable: true }))
      await settle()
    },
    async key(index: number, name: string) {
      slot(index).focus()
      slot(index).dispatchEvent(
        new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }),
      )
      await settle()
    },
    async paste(index: number, text: string) {
      slot(index).focus()
      const event = new Event('paste', { bubbles: true, cancelable: true })
      Object.defineProperty(event, 'clipboardData', { value: { getData: () => text } })
      slot(index).dispatchEvent(event)
      await settle()
    },
  }
}

describe('OTPField: value', () => {
  it('types into the slots, moves focus on and reports each change and the completion once', async () => {
    const onValueChange = vi.fn()
    const onValueComplete = vi.fn()
    const view = await render({ root: { onValueChange, onValueComplete } })
    await view.type(0, '1')
    expect(document.activeElement).toBe(view.slot(1))
    await view.type(1, '2')
    await view.type(2, '3')
    expect(onValueComplete).not.toHaveBeenCalled()
    await view.type(3, '4')
    expect(view.values()).toBe('1234')
    expect(onValueChange.mock.lastCall![0]).toBe('1234')
    expect(onValueChange.mock.lastCall![1].reason).toBe('input-change')
    expect(onValueComplete).toHaveBeenCalledTimes(1)
    expect(onValueComplete.mock.calls[0][0]).toBe('1234')
    expect(view.hidden().value).toBe('1234')
  })

  it('refuses a character the validation type rejects and reports it', async () => {
    const onValueInvalid = vi.fn()
    const view = await render({ root: { onValueInvalid } })
    await view.type(0, 'a')
    expect(view.slot(0).value).toBe('')
    expect(onValueInvalid).toHaveBeenCalledTimes(1)
    const alpha = await render({ root: { validationType: 'alpha' } })
    await alpha.type(0, 'a')
    expect(alpha.slot(0).value).toBe('a')
  })

  it('normalizes typed text', async () => {
    const view = await render({
      root: {
        normalizeValue: (value: string) => value.toUpperCase(),
        validationType: 'alphanumeric',
      },
    })
    await view.type(0, 'a')
    expect(view.slot(0).value).toBe('A')
  })

  it('pastes across the slots and goes back with Backspace', async () => {
    const onValueChange = vi.fn()
    const view = await render({ root: { onValueChange } })
    await view.paste(0, '1234')
    expect(view.values()).toBe('1234')
    expect(onValueChange.mock.lastCall![1].reason).toBe('input-paste')
    await view.key(3, 'Backspace')
    expect(view.values()).toBe('123')
    expect(onValueChange.mock.lastCall![1].reason).toBe('keyboard')
  })

  it('moves with the arrow keys and has one tab stop', async () => {
    const view = await render({ root: { defaultValue: '12' } })
    expect([0, 1, 2, 3].filter((index) => view.slot(index).tabIndex === 0)).toHaveLength(1)
    await view.key(0, 'ArrowRight')
    expect(document.activeElement).toBe(view.slot(1))
    await view.key(1, 'ArrowLeft')
    expect(document.activeElement).toBe(view.slot(0))
  })

  it('shows defaultValue, follows a controlled value and keeps it when the change is canceled', async () => {
    const view = await render({ root: { defaultValue: '12' } })
    expect(view.values()).toBe('12')
    const cancel = await render({
      root: { defaultValue: '1', onValueChange: (_: unknown, details: any) => details.cancel() },
    })
    await cancel.type(1, '2')
    expect(cancel.values()).toBe('1')
    const controlled = await render({ root: { value: '12', onValueChange: () => {} } })
    await controlled.type(2, '3')
    expect(controlled.values()).toBe('12')
    await controlled.update({ root: { value: '1234', onValueChange: () => {} } })
    expect(controlled.values()).toBe('1234')
  })
})

describe('OTPField: attributes and parts', () => {
  it('writes the group, the ids, autoComplete, maxlength, tab stop and hidden input', async () => {
    const view = await render({ root: { id: 'code', name: 'otp', autoComplete: 'one-time-code' } })
    expect(view.get('root')!.getAttribute('role')).toBe('group')
    expect([0, 1, 2, 3].map((index) => view.slot(index).id)).toEqual([
      'code',
      'code-2',
      'code-3',
      'code-4',
    ])
    expect(view.slot(0).getAttribute('autocomplete')).toBe('one-time-code')
    expect(view.slot(1).getAttribute('autocomplete')).toBe('off')
    expect(view.slot(0).maxLength).toBe(4)
    expect(view.hidden().name).toBe('otp')
    expect(view.hidden().getAttribute('maxlength')).toBe('4')
  })

  it('masks, takes inputMode, and disables, locks and requires every slot', async () => {
    const view = await render({
      root: { mask: true, inputMode: 'text', disabled: true, readOnly: true, required: true },
    })
    expect(view.slot(0).type).toBe('password')
    expect(view.slot(0).inputMode).toBe('text')
    expect(view.slot(0).disabled).toBe(true)
    expect(view.slot(0).readOnly).toBe(true)
    expect(view.slot(0).required).toBe(true)
    expect(view.get('root')!.hasAttribute('data-disabled')).toBe(true)
    expect(view.get('root')!.hasAttribute('data-readonly')).toBe(true)
    expect(view.get('root')!.hasAttribute('data-required')).toBe(true)
  })

  it('writes class and style as functions of the root state and of each input state', async () => {
    const view = await render({
      root: {
        defaultValue: '12',
        class: (state: any) => (state.complete ? 'done' : 'partial'),
      },
      input: {
        class: (state: any) => (state.filled ? `filled-${state.index}` : 'empty'),
        style: (state: any) => ({ opacity: state.filled ? '1' : '0.5' }),
      },
    })
    expect(view.get('root')!.className).toBe('partial')
    expect(view.slot(0).className).toBe('filled-0')
    expect(view.slot(3).className).toBe('empty')
    expect(view.slot(3).style.opacity).toBe('0.5')
    await view.type(2, '3')
    await view.type(3, '4')
    expect(view.get('root')!.className).toBe('done')
  })

  it('renders the separator, takes an aria-label on a later slot and warns about the first', async () => {
    const view = await render({ input: { 'aria-label': 'Digit' } })
    expect(view.get('separator')).not.toBeNull()
    expect(view.slot(1).getAttribute('aria-label')).toBe('Digit')
    expect(view.slot(0).hasAttribute('aria-label')).toBe(false)
    expect(errors.splice(0)).toHaveLength(1)
  })

  it('submits automatically when complete with autoSubmit', async () => {
    const onFormSubmit = vi.fn()
    const view = await render({ variant: 'form', onFormSubmit, root: { autoSubmit: true } })
    await view.paste(0, '1234')
    await settle()
    expect(onFormSubmit).toHaveBeenCalledTimes(1)
    expect(onFormSubmit.mock.calls[0][0]).toEqual({ code: '1234' })
  })
})

describe('OTPField in a Field and a Form', () => {
  it('is named by the Field label on the first input and reports focus, touched, dirty and filled', async () => {
    const view = await render({ variant: 'field' })
    expect(view.get('label')!.getAttribute('for')).toBe(view.slot(0).id)
    const field = view.container.firstElementChild as HTMLElement
    view.slot(0).focus()
    await settle()
    expect(field.hasAttribute('data-focused')).toBe(true)
    await view.type(0, '1')
    expect(field.hasAttribute('data-dirty')).toBe(true)
    expect(field.hasAttribute('data-filled')).toBe(true)
    view.slot(1).blur()
    await settle()
    expect(field.hasAttribute('data-touched')).toBe(true)
    expect(field.hasAttribute('data-focused')).toBe(false)
  })

  it('submits the code under the Field name', async () => {
    const onFormSubmit = vi.fn()
    const view = await render({ variant: 'form', onFormSubmit })
    await view.paste(0, '1234')
    view.get('submit')!.click()
    await settle()
    expect(onFormSubmit.mock.calls.at(-1)![0]).toEqual({ code: '1234' })
  })
})
