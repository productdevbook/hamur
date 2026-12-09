import { flushSync, mount, tick, unmount } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'
import SegmentGroupAuditFixture from './fixtures/SegmentGroupAuditFixture.svelte'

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
  apps.push(mount(SegmentGroupAuditFixture, { target: container, props: current }))
  flushSync()
  await settle()
  const get = (id: string) => container.querySelector<HTMLElement>(`[data-testid=${id}]`)!
  const maybe = (id: string) => container.querySelector<HTMLElement>(`[data-testid=${id}]`)
  const input = (value: string) =>
    container.querySelector<HTMLInputElement>(`input[type=radio][value=${value}]`)!
  return {
    container,
    current,
    get,
    maybe,
    input,
    async update(next: Record<string, any>) {
      Object.assign(current, next)
      await settle()
    },
    async click(id: string) {
      get(id).click()
      await settle()
    },
    async key(id: string, key: string) {
      get(id).focus()
      get(id).dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
      await settle()
    },
  }
}

const checked = (element: HTMLElement) => element.getAttribute('aria-checked')

describe('SegmentGroup: value', () => {
  it('reports the value, the reason and the event once, and checks the segment', async () => {
    const onValueChange = vi.fn()
    const view = await render({ group: { defaultValue: 'a', onValueChange } })
    expect(checked(view.get('a'))).toBe('true')
    await view.click('b')
    expect(onValueChange).toHaveBeenCalledTimes(1)
    const [value, details] = onValueChange.mock.calls[0]
    expect(value).toBe('b')
    expect(details.reason).toBe('none')
    expect(details.event).toBeInstanceOf(Event)
    expect(checked(view.get('b'))).toBe('true')
    expect(checked(view.get('a'))).toBe('false')
    expect(view.input('b').checked).toBe(true)
  })

  it('follows a controlled value, keeps it when the app does not change it', async () => {
    const onValueChange = vi.fn()
    const view = await render({ group: { value: 'a', onValueChange } })
    await view.click('b')
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(checked(view.get('a'))).toBe('true')
    expect(view.input('a').checked).toBe(true)
    expect(view.input('b').checked).toBe(false)
    await view.update({ group: { value: 'c', onValueChange } })
    expect(checked(view.get('c'))).toBe('true')
  })

  it('keeps the value when the change is canceled', async () => {
    const view = await render({
      group: { defaultValue: 'a', onValueChange: (_: unknown, details: any) => details.cancel() },
    })
    await view.click('c')
    expect(checked(view.get('a'))).toBe('true')
    expect(view.input('a').checked).toBe(true)
    expect(view.input('c').checked).toBe(false)
  })

  it('checks nothing without a value, and clears with a null controlled value', async () => {
    const view = await render({ group: { value: 'a', onValueChange: vi.fn() } })
    expect(view.maybe('indicator')).not.toBeNull()
    await view.update({ group: { value: null, onValueChange: vi.fn() } })
    expect(view.container.querySelectorAll('input:checked').length).toBe(0)
    // In a browser the Indicator stays until its exit (`data-ending-style`) finishes.
    await vi.waitFor(() => expect(view.maybe('indicator')).toBeNull())
  })

  it('warns once in development about a controlled value without onValueChange', async () => {
    await render({ group: { value: 'a' } })
    expect(errors.length).toBe(1)
    expect(String(errors[0][0])).toContain('onValueChange')
    errors.splice(0)
  })

  it('does not warn about a controlled value with onValueChange or readOnly', async () => {
    await render({ group: { value: 'a', onValueChange: vi.fn() } })
    await render({ group: { value: 'a', readOnly: true } })
  })
})

describe('SegmentGroup: attributes and states', () => {
  it('renders the radio group role, the orientation and the segments as radios', async () => {
    const view = await render({ group: { defaultValue: 'a' } })
    const group = view.get('group')
    expect(group.tagName).toBe('DIV')
    expect(group.getAttribute('role')).toBe('radiogroup')
    expect(group.getAttribute('aria-orientation')).toBe('horizontal')
    expect(group.getAttribute('data-orientation')).toBe('horizontal')
    expect(view.get('a').tagName).toBe('SPAN')
    expect(view.get('a').getAttribute('role')).toBe('radio')
    expect(view.get('a').getAttribute('data-orientation')).toBe('horizontal')
    expect(view.get('a').hasAttribute('data-checked')).toBe(true)
    expect(view.get('b').hasAttribute('data-unchecked')).toBe(true)
    const vertical = await render({ group: { orientation: 'vertical' } })
    expect(vertical.get('group').getAttribute('aria-orientation')).toBe('vertical')
    expect(vertical.get('group').getAttribute('data-orientation')).toBe('vertical')
    expect(vertical.get('b').getAttribute('data-orientation')).toBe('vertical')
  })

  it('states disabled, readOnly and required on the group and the segments', async () => {
    const view = await render({ group: { disabled: true, readOnly: true, required: true } })
    const group = view.get('group')
    expect(group.getAttribute('aria-disabled')).toBe('true')
    expect(group.getAttribute('aria-readonly')).toBe('true')
    expect(group.getAttribute('aria-required')).toBe('true')
    expect(group.hasAttribute('data-disabled')).toBe(true)
    expect(view.get('a').hasAttribute('data-disabled')).toBe(true)
    const own = await render({ a: { disabled: true } })
    expect(own.get('a').hasAttribute('data-disabled')).toBe(true)
    expect(own.get('b').hasAttribute('data-disabled')).toBe(false)
  })

  it('does not check a disabled segment and keeps a read-only group', async () => {
    const onValueChange = vi.fn()
    const view = await render({
      group: { defaultValue: 'a', onValueChange },
      b: { disabled: true },
    })
    await view.click('b')
    expect(onValueChange).not.toHaveBeenCalled()
    const readOnly = await render({ group: { defaultValue: 'a', readOnly: true, onValueChange } })
    await readOnly.click('c')
    expect(onValueChange).not.toHaveBeenCalled()
    expect(checked(readOnly.get('a'))).toBe('true')
  })

  it('renders the hidden inputs with the name, the form and the required state', async () => {
    const view = await render({
      group: { name: 'view', form: 'f', required: true, defaultValue: 'b' },
    })
    expect(view.input('b').name).toBe('view')
    expect(view.input('b').getAttribute('form')).toBe('f')
    expect(view.input('b').required).toBe(true)
    expect(view.input('b').checked).toBe(true)
  })

  it('hands a segment its hidden input through inputRef, as an object and as a function', async () => {
    const object = { current: null as HTMLInputElement | null }
    const fn = vi.fn()
    const view = await render({ a: { inputRef: object }, b: { inputRef: fn } })
    expect(view.current.a.inputRef.current).toBe(view.input('a'))
    expect(fn.mock.calls.at(-1)![0]).toBe(view.input('b'))
  })
})

describe('SegmentGroup: Indicator', () => {
  it('renders only while a segment is checked, as a hidden presentational span', async () => {
    const view = await render({ group: { defaultValue: 'a' } })
    const indicator = view.get('indicator')
    expect(indicator.tagName).toBe('SPAN')
    expect(indicator.getAttribute('role')).toBe('presentation')
    expect(indicator.getAttribute('data-orientation')).toBe('horizontal')
    const empty = await render()
    expect(empty.maybe('indicator')).toBeNull()
    await empty.click('b')
    expect(empty.maybe('indicator')).not.toBeNull()
  })

  it('follows the checked segment and keeps its element', async () => {
    const view = await render({ group: { defaultValue: 'a' } })
    const indicator = view.get('indicator')
    await view.click('b')
    expect(view.get('indicator')).toBe(indicator)
    expect(indicator.hasAttribute('data-activation-direction')).toBe(true)
  })

  it('shows the state to a render snippet', async () => {
    const view = await render({ variant: 'render', group: { defaultValue: 'a', disabled: false } })
    expect(view.get('group').getAttribute('data-seen')).toBe('a-horizontal-false')
    expect(view.get('a').getAttribute('data-seen')).toBe('true-horizontal')
    expect(view.get('indicator').getAttribute('data-seen')).toMatch(
      /^a-horizontal-[a-z]+-(true|false)$/,
    )
  })

  it('warns in development about a second indicator in one root', async () => {
    await render({ variant: 'two-indicators' })
    expect(errors.length).toBe(1)
    expect(String(errors[0][0])).toContain('Indicator')
    errors.splice(0)
  })
})

describe('SegmentGroup: keyboard', () => {
  it('moves the checked segment with the arrow keys', async () => {
    const view = await render({ group: { defaultValue: 'a' } })
    await view.key('a', 'ArrowRight')
    expect(document.activeElement).toBe(view.get('b'))
    expect(checked(view.get('b'))).toBe('true')
    await view.key('b', 'ArrowLeft')
    expect(checked(view.get('a'))).toBe('true')
  })

  it('wraps with the arrow keys, and follows vertical and right-to-left', async () => {
    const view = await render({ group: { defaultValue: 'c' } })
    await view.key('c', 'ArrowRight')
    expect(checked(view.get('a'))).toBe('true')
    const vertical = await render({ group: { defaultValue: 'a', orientation: 'vertical' } })
    await vertical.key('a', 'ArrowDown')
    expect(checked(vertical.get('b'))).toBe('true')
    const rtl = await render({ variant: 'direction', group: { defaultValue: 'a' } })
    await rtl.key('a', 'ArrowLeft')
    expect(checked(rtl.get('b'))).toBe('true')
  })

  it('keeps one tab stop on the checked segment', async () => {
    const view = await render({ group: { defaultValue: 'b' } })
    expect(view.get('b').getAttribute('tabindex')).toBe('0')
    expect(view.get('a').getAttribute('tabindex')).toBe('-1')
  })
})

describe('SegmentGroup: Field and Form', () => {
  it('names the group from the Field label, not each segment', async () => {
    const view = await render({ variant: 'field' })
    const label = view.get('label')
    expect(view.get('group').getAttribute('aria-labelledby')).toBe(label.id)
    expect(view.get('a').getAttribute('aria-labelledby')).not.toBe(label.id)
  })

  it('submits the checked value with a form', async () => {
    const onFormSubmit = vi.fn()
    const view = await render({ variant: 'form', onFormSubmit, group: { defaultValue: 'b' } })
    await view.click('c')
    view.get('submit').click()
    await settle()
    expect(onFormSubmit).toHaveBeenCalledTimes(1)
    expect(onFormSubmit.mock.calls[0][0].view).toBe('c')
  })

  it('takes the Field disabled state', async () => {
    const view = await render({ variant: 'field', field: { disabled: true } })
    expect(view.get('group').hasAttribute('data-disabled')).toBe(true)
    expect(view.get('a').hasAttribute('data-disabled')).toBe(true)
  })
})

describe('SegmentGroup: rendering idioms', () => {
  it('takes class and style as functions of the state', async () => {
    const view = await render({
      group: {
        defaultValue: 'a',
        class: (state: any) => `v-${state.value}-${state.orientation}`,
        style: (state: any) => ({ opacity: state.value === 'a' ? '0.5' : '1' }),
      },
      a: { class: (state: any) => `i-${state.checked}-${state.orientation}` },
    })
    expect(view.get('group').className).toBe('v-a-horizontal')
    expect(view.get('group').style.opacity).toBe('0.5')
    expect(view.get('a').className).toBe('i-true-horizontal')
    await view.click('b')
    expect(view.get('group').className).toBe('v-b-horizontal')
    expect(view.get('group').style.opacity).toBe('1')
  })

  it('binds the ref, passes attributes and runs handlers', async () => {
    const onclick = vi.fn()
    const view = await render({ group: { id: 'seg', 'data-extra': 'x' }, a: { onclick } })
    expect(view.current.ref).toBe(view.get('group'))
    expect(view.get('group').id).toBe('seg')
    expect(view.get('group').getAttribute('data-extra')).toBe('x')
    view.get('a').click()
    await settle()
    expect(onclick).toHaveBeenCalledTimes(1)
  })

  it('throws a pointed error for an item outside a group', async () => {
    const container = document.createElement('div')
    document.body.append(container)
    expect(() =>
      mount(SegmentGroupAuditFixture, { target: container, props: { variant: 'item-alone' } }),
    ).toThrow('SegmentGroupRootContext is missing')
  })

  it('throws a pointed error for an indicator outside a group', async () => {
    const container = document.createElement('div')
    document.body.append(container)
    expect(() =>
      mount(SegmentGroupAuditFixture, { target: container, props: { variant: 'indicator-alone' } }),
    ).toThrow('SegmentGroupRootContext is missing')
  })
})
