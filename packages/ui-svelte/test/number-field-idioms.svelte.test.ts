import { flushSync, mount, tick, unmount } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'
import NumberFieldAuditFixture from './fixtures/NumberFieldAuditFixture.svelte'

class Holder<T> {
  current: T | null = null
}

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

const format = (value: number) => new Intl.NumberFormat().format(value)

async function render(props: Record<string, any> = {}) {
  const container = document.createElement('div')
  document.body.append(container)
  const current = $state({ ...props })
  apps.push(mount(NumberFieldAuditFixture, { target: container, props: current }))
  flushSync()
  await settle()
  const get = (id: string) => container.querySelector<HTMLElement>(`[data-testid=${id}]`)
  const input = () => get('input') as HTMLInputElement
  return {
    container,
    current,
    get,
    input,
    hidden: () => container.querySelector<HTMLInputElement>('input[type=number]')!,
    async update(next: Record<string, any>) {
      Object.assign(current, next)
      await settle()
    },
    async key(name: string, init: KeyboardEventInit = {}) {
      input().focus()
      input().dispatchEvent(
        new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...init }),
      )
      await settle()
    },
    async type(text: string) {
      input().focus()
      input().value = text
      input().dispatchEvent(new Event('input', { bubbles: true, cancelable: true }))
      await settle()
    },
    async blur() {
      input().blur()
      await settle()
    },
    async press(id: string) {
      get(id)!.click()
      await settle()
    },
  }
}

describe('NumberField: value', () => {
  it('shows defaultValue formatted and steps with the arrow keys, reporting reason and direction', async () => {
    const onValueChange = vi.fn()
    const view = await render({ root: { defaultValue: 5, onValueChange } })
    expect(view.input().value).toBe(format(5))
    await view.key('ArrowUp')
    expect(view.input().value).toBe(format(6))
    const [value, details] = onValueChange.mock.calls[0]
    expect(value).toBe(6)
    expect(details.reason).toBe('keyboard')
    expect(details.direction).toBe(1)
    expect(details.event).toBeInstanceOf(Event)
    await view.key('ArrowDown')
    expect(view.input().value).toBe(format(5))
  })

  it('steps by largeStep with Shift and by smallStep with Alt', async () => {
    const view = await render({
      root: { defaultValue: 5, step: 1, largeStep: 10, smallStep: 0.5 },
    })
    await view.key('ArrowUp', { shiftKey: true })
    expect(view.input().value).toBe(format(15))
    await view.key('ArrowDown', { altKey: true })
    expect(view.input().value).toBe(format(14.5))
  })

  it('keeps the value when a change is canceled', async () => {
    const view = await render({
      root: { defaultValue: 5, onValueChange: (_: unknown, details: any) => details.cancel() },
    })
    await view.key('ArrowUp')
    expect(view.input().value).toBe(format(5))
  })

  it('follows a controlled value that the parent does not take', async () => {
    const onValueChange = vi.fn()
    const view = await render({ root: { value: 3, onValueChange } })
    await view.key('ArrowUp')
    expect(onValueChange).toHaveBeenCalledWith(4, expect.anything())
    expect(view.input().value).toBe(format(3))
    await view.update({ root: { value: 8, onValueChange } })
    expect(view.input().value).toBe(format(8))
    await view.update({ root: { value: null, onValueChange } })
    expect(view.input().value).toBe('')
  })

  it('keeps typed text until blur, then formats and commits it', async () => {
    const onValueChange = vi.fn()
    const onValueCommitted = vi.fn()
    const view = await render({ root: { defaultValue: 1, onValueChange, onValueCommitted } })
    await view.type('1234')
    expect(view.input().value).toBe('1234')
    expect(onValueChange.mock.lastCall![0]).toBe(1234)
    expect(onValueChange.mock.lastCall![1].reason).toBe('input-change')
    await view.blur()
    expect(view.input().value).toBe(format(1234))
    expect(onValueCommitted).toHaveBeenCalledTimes(1)
    expect(onValueCommitted.mock.calls[0][0]).toBe(1234)
    expect(onValueCommitted.mock.calls[0][1].reason).toBe('input-blur')
  })

  it('clears with an empty input', async () => {
    const onValueChange = vi.fn()
    const view = await render({ root: { defaultValue: 5, onValueChange } })
    await view.type('')
    expect(onValueChange.mock.lastCall![0]).toBe(null)
    expect(onValueChange.mock.lastCall![1].reason).toBe('input-clear')
  })

  it('formats with format and locale', async () => {
    const view = await render({
      root: {
        defaultValue: 0.5,
        locale: 'de-DE',
        format: { style: 'percent' },
      },
    })
    expect(view.input().value).toBe(
      new Intl.NumberFormat('de-DE', { style: 'percent' }).format(0.5),
    )
  })

  it('clamps with min and max, and allowOutOfRange keeps typed values', async () => {
    const view = await render({ root: { defaultValue: 9, min: 0, max: 10 } })
    await view.key('ArrowUp')
    await view.key('ArrowUp')
    expect(view.input().value).toBe(format(10))
    const loose = await render({
      root: { defaultValue: 5, min: 0, max: 10, allowOutOfRange: true },
    })
    await loose.type('50')
    await loose.blur()
    expect(loose.input().value).toBe(format(50))
  })

  it('snaps on step and accepts step="any"', async () => {
    const view = await render({ root: { defaultValue: 3, step: 5, min: 0, snapOnStep: true } })
    await view.key('ArrowUp')
    expect(view.input().value).toBe(format(5))
    const any = await render({ root: { defaultValue: 3, step: 'any' } })
    await any.key('ArrowUp')
    expect(any.input().value).toBe(format(4))
  })

  it('steps with the wheel when allowWheelScrub is set and the input is focused', async () => {
    const view = await render({ root: { defaultValue: 5, allowWheelScrub: true } })
    view.input().focus()
    view
      .input()
      .dispatchEvent(new WheelEvent('wheel', { deltaY: -1, bubbles: true, cancelable: true }))
    await settle()
    expect(view.input().value).toBe(format(6))
  })

  it('ignores a prevented oninput', async () => {
    const view = await render({
      root: { defaultValue: 5 },
      input: { oninput: (event: Event) => event.preventDefault() },
    })
    await view.type('77')
    expect(view.input().value).toBe(format(5))
  })
})

describe('NumberField: steppers, states and parts', () => {
  it('presses the steppers with their labels, boundary and ids', async () => {
    const onValueChange = vi.fn()
    const view = await render({ root: { defaultValue: 9, max: 10, onValueChange } })
    expect(view.get('increment')!.getAttribute('aria-label')).toBe('Increase')
    expect(view.get('decrement')!.getAttribute('aria-label')).toBe('Decrease')
    expect(view.get('increment')!.getAttribute('aria-controls')).toBe(view.input().id)
    await view.press('increment')
    expect(view.input().value).toBe(format(10))
    expect(onValueChange.mock.lastCall![1].reason).toBe('increment-press')
    expect(
      view.get('increment')!.hasAttribute('disabled') ||
        view.get('increment')!.getAttribute('aria-disabled') === 'true',
    ).toBe(true)
    await view.press('decrement')
    expect(view.input().value).toBe(format(9))
    expect(onValueChange.mock.lastCall![1].reason).toBe('decrement-press')
  })

  it('disables the parts, and the steppers on their own', async () => {
    const view = await render({ root: { defaultValue: 5, disabled: true } })
    expect(view.input().disabled).toBe(true)
    expect(view.get('root')!.hasAttribute('data-disabled')).toBe(true)
    expect(view.get('group')!.hasAttribute('data-disabled')).toBe(true)
    await view.press('increment')
    expect(view.hidden().value).toBe('5')
    const own = await render({ root: { defaultValue: 5 }, increment: { disabled: true } })
    await own.press('increment')
    expect(own.input().value).toBe(format(5))
    await own.press('decrement')
    expect(own.input().value).toBe(format(4))
  })

  it('takes readOnly and required', async () => {
    const view = await render({ root: { defaultValue: 5, readOnly: true, required: true } })
    expect(view.input().readOnly).toBe(true)
    expect(view.input().required).toBe(true)
    expect(view.get('root')!.hasAttribute('data-readonly')).toBe(true)
    expect(view.get('root')!.hasAttribute('data-required')).toBe(true)
    await view.key('ArrowUp')
    expect(view.input().value).toBe(format(5))
  })

  it('renders non-native steppers and render snippets', async () => {
    const view = await render({ variant: 'render' })
    expect(view.get('decrement')!.tagName).toBe('SPAN')
    expect(view.get('decrement')!.getAttribute('role')).toBe('button')
    expect(view.get('decrement')!.getAttribute('data-seen')).toBe('false')
    expect(view.input().getAttribute('data-seen')).toBe('false')
  })

  it('writes class and style as functions of the state on each part', async () => {
    const view = await render({
      root: { defaultValue: 1 },
      input: {
        class: (state: any) => (state.value === 1 ? 'one' : 'other'),
        style: (state: any) => ({ opacity: state.value === 1 ? '1' : '0.5' }),
      },
    })
    expect(view.input().className).toBe('one')
    expect(view.input().style.opacity).toBe('1')
    await view.key('ArrowUp')
    expect(view.input().className).toBe('other')
  })

  it('submits through the hidden input with name, form and value', async () => {
    const holder = new Holder<HTMLInputElement>()
    const view = await render({ root: { defaultValue: 7, form: 'f', inputRef: holder } })
    expect(view.hidden().name).toBe('qty')
    expect(view.hidden().value).toBe('7')
    expect(view.hidden().getAttribute('form')).toBe('f')
    expect(holder.current).toBe(view.hidden())
  })

  it('renders the scrub area and keeps its cursor out until scrubbing', async () => {
    const view = await render({ scrub: { direction: 'vertical', pixelSensitivity: 3 } })
    expect(view.get('scrub')!.getAttribute('role')).toBe('presentation')
    expect(view.get('cursor')).toBeNull()
  })
})

describe('NumberField in a Field and a Form', () => {
  it('is named by the Field label and reports focused, filled, dirty and touched', async () => {
    const view = await render({ variant: 'field' })
    expect(view.get('label')!.getAttribute('for')).toBe(view.input().id)
    expect(view.input().getAttribute('aria-describedby')).toContain(view.get('description')!.id)
    const field = view.container.firstElementChild as HTMLElement
    view.input().focus()
    await settle()
    expect(field.hasAttribute('data-focused')).toBe(true)
    await view.type('5')
    expect(field.hasAttribute('data-filled')).toBe(true)
    expect(field.hasAttribute('data-dirty')).toBe(true)
    await view.blur()
    expect(field.hasAttribute('data-touched')).toBe(true)
    expect(field.hasAttribute('data-focused')).toBe(false)
  })

  it('validates on blur and shows a required error', async () => {
    const view = await render({
      variant: 'field',
      field: { validationMode: 'onBlur' },
      root: { required: true },
    })
    await view.type('5')
    await view.type('')
    await view.blur()
    expect(view.get('error')).not.toBeNull()
  })

  it('submits the number under the Field name', async () => {
    const onFormSubmit = vi.fn()
    const view = await render({ variant: 'form', onFormSubmit, root: { defaultValue: 3 } })
    await view.key('ArrowUp')
    view.get('submit')!.click()
    await settle()
    expect(onFormSubmit).toHaveBeenCalledTimes(1)
    expect(onFormSubmit.mock.calls[0][0]).toEqual({ qty: 4 })
  })
})
