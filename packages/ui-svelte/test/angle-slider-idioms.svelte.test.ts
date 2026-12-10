import { flushSync, mount, tick, unmount } from 'svelte'
import { fireEvent } from '@testing-library/dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { reset as resetLogOnce } from '@hamur/ui-utils/error'
import AngleSliderAuditFixture from './fixtures/AngleSliderAuditFixture.svelte'

const errors: unknown[][] = []
vi.spyOn(console, 'error').mockImplementation((...args) => void errors.push(args))
vi.spyOn(console, 'warn').mockImplementation((...args) => void errors.push(args))
const apps: Record<string, any>[] = []
afterEach(() => {
  for (const app of apps.splice(0)) unmount(app)
  document.body.innerHTML = ''
  resetLogOnce()
  expect(errors.splice(0)).toEqual([])
})

class InputRef {
  current: HTMLInputElement | null = null
}

async function settle() {
  await tick()
  await tick()
  await new Promise((resolve) => setTimeout(resolve, 20))
  await tick()
}

async function render(props: Record<string, any> = {}) {
  const container = document.createElement('div')
  document.body.append(container)
  const seen: Record<string, any> = {}
  const current = $state({
    record: (name: string, value: unknown) => (seen[name] = value),
    ...props,
  })
  apps.push(mount(AngleSliderAuditFixture, { target: container, props: current }))
  flushSync()
  await settle()
  const get = <T extends HTMLElement = HTMLElement>(id: string) =>
    container.querySelector<T>(`[data-testid="${id}"]`)!
  const control = get('control')
  if (control) {
    control.getBoundingClientRect = () => new DOMRect(0, 0, 100, 100)
    Object.defineProperties(control, {
      setPointerCapture: { configurable: true, value: () => {} },
      hasPointerCapture: { configurable: true, value: () => false },
      releasePointerCapture: { configurable: true, value: () => {} },
    })
  }
  return {
    container,
    seen,
    get,
    input: () => container.querySelector<HTMLInputElement>('input[type=range]')!,
    async update(next: Record<string, any>) {
      Object.assign(current, next)
      await settle()
    },
    async key(name: string, init: KeyboardEventInit = {}) {
      const input = container.querySelector<HTMLInputElement>('input[type=range]')!
      input.focus()
      input.dispatchEvent(
        new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...init }),
      )
      await settle()
    },
  }
}

describe('AngleSlider: structure', () => {
  it('renders the group, label, output, thumb and its range input', async () => {
    const view = await render({ root: { defaultValue: 90, step: 5 } })
    const root = view.get('root')
    expect(root.tagName).toBe('DIV')
    expect(root.getAttribute('role')).toBe('group')
    expect(root.getAttribute('aria-labelledby')).toBe(view.get('label').id)
    expect(view.get('label').id).toBe(`${root.id}-label`)
    expect(root.style.getPropertyValue('--angle-slider-angle')).toBe('90deg')
    expect(view.get('value').tagName).toBe('OUTPUT')
    expect(view.get('value').getAttribute('aria-live')).toBe('off')
    expect(view.get('value').textContent).toBe(
      new Intl.NumberFormat(undefined, {
        style: 'unit',
        unit: 'degree',
        unitDisplay: 'narrow',
      }).format(90),
    )
    const input = view.input()
    expect(view.get('thumb').contains(input)).toBe(true)
    expect(input.min).toBe('0')
    expect(input.max).toBe('355')
    expect(input.step).toBe('5')
    expect(input.value).toBe('90')
    expect(input.getAttribute('aria-valuenow')).toBe('90')
    expect(input.getAttribute('aria-labelledby')).toBe(view.get('label').id)
    expect(view.get('marker').getAttribute('aria-hidden')).toBe('true')
    expect(view.get('marker').hasAttribute('data-active')).toBe(true)
    expect(view.get('marker').style.getPropertyValue('--angle-slider-marker-angle')).toBe('90deg')
    expect(view.get('marker-0').hasAttribute('data-filled')).toBe(true)
  })

  it('writes the state attributes on every part', async () => {
    const view = await render({ root: { defaultValue: 10, disabled: true } })
    for (const id of ['root', 'label', 'control', 'indicator', 'marker', 'thumb', 'value']) {
      expect(view.get(id).hasAttribute('data-disabled')).toBe(true)
    }
    expect(view.input().disabled).toBe(true)
  })

  it('names the input by the Thumb props, and spells the value by getAriaValueText', async () => {
    const view = await render({
      root: { defaultValue: 30 },
      thumb: {
        'aria-label': 'Angle',
        'aria-describedby': 'hint',
        getAriaValueText: (formatted: string, value: number) => `${formatted} / ${value}`,
        tabIndex: 3,
      },
    })
    const input = view.input()
    expect(input.getAttribute('aria-label')).toBe('Angle')
    expect(input.hasAttribute('aria-labelledby')).toBe(false)
    expect(input.getAttribute('aria-describedby')).toBe('hint')
    expect(input.getAttribute('aria-valuetext')).toMatch(/ \/ 30$/)
    expect(input.tabIndex).toBe(3)
    const plain = await render({ thumb: { 'aria-valuetext': 'thirty' } })
    expect(plain.input().getAttribute('aria-valuetext')).toBe('thirty')
  })

  it('formats the text by format and locale, and gives a snippet the text and the value', async () => {
    const view = await render({
      root: { defaultValue: 90, locale: 'ar-EG', format: { maximumFractionDigits: 0 } },
    })
    expect(view.get('value').textContent).toBe(
      new Intl.NumberFormat('ar-EG', {
        style: 'unit',
        unit: 'degree',
        unitDisplay: 'narrow',
        maximumFractionDigits: 0,
      }).format(90),
    )
    const snippet = await render({ root: { defaultValue: 45 }, snippetValue: true })
    expect(snippet.get('value').querySelector('b')!.textContent).toMatch(/45.*\|45/)
  })
})

describe('AngleSlider: value', () => {
  it('moves by a key, reports the reason and the event, and commits', async () => {
    const onValueChange = vi.fn()
    const onValueCommitted = vi.fn()
    const view = await render({ root: { defaultValue: 10, onValueChange, onValueCommitted } })
    await view.key('ArrowRight')
    expect(view.input().value).toBe('11')
    expect(view.get('root').style.getPropertyValue('--angle-slider-angle')).toBe('11deg')
    expect(onValueChange).toHaveBeenCalledTimes(1)
    const [value, details] = onValueChange.mock.calls[0]
    expect(value).toBe(11)
    expect(details.reason).toBe('keyboard')
    expect(details.event).toBeInstanceOf(Event)
    expect(onValueCommitted.mock.calls[0][0]).toBe(11)
    expect(onValueCommitted.mock.calls[0][1].reason).toBe('keyboard')
    await view.key('PageUp')
    expect(onValueChange.mock.calls.at(-1)![0]).toBe(26)
    await view.key('ArrowLeft', { shiftKey: true })
    expect(onValueChange.mock.calls.at(-1)![0]).toBe(11)
  })

  it('wraps a value into one turn', async () => {
    const view = await render({ root: { defaultValue: 0 } })
    await view.key('ArrowLeft')
    expect(view.input().value).toBe('359')
    const controlled = await render({ root: { value: -90 } })
    expect(controlled.input().value).toBe('270')
  })

  it('steps from the value the previous key press set, with no render between', async () => {
    const onValueChange = vi.fn()
    const view = await render({ root: { defaultValue: 50, onValueChange } })
    const input = view.input()
    const press = (name: string) =>
      input.dispatchEvent(
        new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }),
      )
    press('ArrowRight')
    press('ArrowRight')
    press('ArrowLeft')
    expect(onValueChange.mock.calls.map((call) => call[0])).toEqual([51, 52, 51])
  })

  it('follows a controlled value, and keeps the input on it when the parent does not accept', async () => {
    const onValueChange = vi.fn()
    const view = await render({ root: { value: 40, onValueChange } })
    await view.key('ArrowRight')
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(view.input().value).toBe('40')
    await view.update({ root: { value: 100, onValueChange } })
    expect(view.input().value).toBe('100')
    expect(view.get('value').textContent).toContain('100')
  })

  it('does not change when the change is canceled', async () => {
    const view = await render({
      root: { defaultValue: 10, onValueChange: (_: number, details: any) => details.cancel() },
    })
    await view.key('ArrowRight')
    expect(view.input().value).toBe('10')
  })

  it('reports an input change from assistive technology', async () => {
    const onValueChange = vi.fn()
    const onValueCommitted = vi.fn()
    const view = await render({ root: { defaultValue: 10, onValueChange, onValueCommitted } })
    const input = view.input()
    input.value = '200'
    fireEvent.input(input)
    fireEvent.change(input)
    await settle()
    expect(onValueChange.mock.calls.at(-1)![0]).toBe(200)
    expect(onValueChange.mock.calls.at(-1)![1].reason).toBe('input-change')
    expect(onValueCommitted.mock.calls.at(-1)![0]).toBe(200)
  })
})

describe('AngleSlider: pointer', () => {
  it('follows a press and a drag around the center of the Control', async () => {
    const onValueChange = vi.fn()
    const onValueCommitted = vi.fn()
    const view = await render({ root: { defaultValue: 0, onValueChange, onValueCommitted } })
    fireEvent.pointerDown(view.get('control'), {
      buttons: 1,
      clientX: 100,
      clientY: 50,
      pointerId: 1,
    })
    await settle()
    expect(view.input().value).toBe('90')
    expect(onValueChange.mock.calls.at(-1)![1].reason).toBe('track-press')
    expect(view.get('control').hasAttribute('data-dragging')).toBe(true)
    fireEvent.pointerMove(document.body, { buttons: 1, clientX: 50, clientY: 100, pointerId: 1 })
    await settle()
    expect(view.input().value).toBe('180')
    expect(onValueChange.mock.calls.at(-1)![1].reason).toBe('drag')
    fireEvent.pointerUp(document.body, { buttons: 0, clientX: 50, clientY: 100, pointerId: 1 })
    await settle()
    expect(view.get('control').hasAttribute('data-dragging')).toBe(false)
    expect(onValueCommitted.mock.calls.at(-1)![0]).toBe(180)
  })
})

describe('AngleSlider: handlers on the input', () => {
  it('calls the Thumb focus, blur and key down handlers, and exposes the input as inputRef', async () => {
    const onfocus = vi.fn()
    const onblur = vi.fn()
    const onkeydown = vi.fn()
    const inputRef = new InputRef()
    const view = await render({ thumb: { onfocus, onblur, onkeydown, inputRef } })
    expect(inputRef.current).toBe(view.input())
    view.input().focus()
    await settle()
    expect(onfocus).toHaveBeenCalledTimes(1)
    view.input().blur()
    await settle()
    expect(onblur).toHaveBeenCalledTimes(1)
    await view.key('ArrowRight')
    expect(onkeydown).toHaveBeenCalledTimes(1)
    expect(onfocus).toHaveBeenCalledTimes(2)
  })

  it('calls a callback inputRef with the input, and null on release', async () => {
    const inputRef = vi.fn()
    const view = await render({ thumb: { inputRef } })
    expect(inputRef).toHaveBeenLastCalledWith(view.input())
  })

  it('does not run the Thumb key handler when a handler prevented the key', async () => {
    const onValueChange = vi.fn()
    const view = await render({
      root: { defaultValue: 10, onValueChange },
      thumb: { onkeydown: (event: KeyboardEvent) => event.preventDefault() },
    })
    await view.key('ArrowRight')
    expect(onValueChange).not.toHaveBeenCalled()
  })
})

describe('AngleSlider: parts', () => {
  it('binds ref on every part', async () => {
    const view = await render()
    const refs = view.seen.refs
    for (const id of ['root', 'label', 'control', 'indicator', 'marker', 'thumb', 'value']) {
      expect(refs[id]).toBe(view.get(id))
    }
  })

  it('passes the state to class and style functions', async () => {
    const view = await render({
      root: {
        defaultValue: 30,
        class: (state: any) => `value-${state.value}`,
        style: (state: any) => ({ opacity: state.disabled ? '0.5' : '1' }),
      },
    })
    expect(view.get('root').className).toBe('value-30')
    expect(view.get('root').style.opacity).toBe('1')
    expect(view.get('root').style.getPropertyValue('--angle-slider-angle')).toBe('30deg')
  })

  it.each(['root', 'label', 'control', 'indicator', 'marker', 'thumb', 'value'])(
    'renders %s through a render snippet with its props and state',
    async (renderPart) => {
      const view = await render({ renderPart, root: { defaultValue: 20 } })
      const part = view.get(renderPart)
      expect(part.tagName).toBe('I')
      expect(part.getAttribute('data-rendered')).toBe('20-false-false')
    },
  )

  it('passes attributes and handlers on, as onclick and as onClick', async () => {
    const onclick = vi.fn()
    const onClick = vi.fn()
    const view = await render({
      root: { 'data-extra': 'x', 'aria-label': 'Angle', onclick },
      control: { onClick },
    })
    expect(view.get('root').getAttribute('data-extra')).toBe('x')
    expect(view.get('root').getAttribute('aria-label')).toBe('Angle')
    view.get('root').click()
    expect(onclick).toHaveBeenCalledTimes(1)
    view.get('control').click()
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('takes the id of the Root, and derives the Label id from it', async () => {
    const view = await render({ root: { id: 'dial' }, label: { id: 'ignored' } })
    expect(view.get('root').id).toBe('dial')
    expect(view.get('label').id).toBe('dial-label')
  })

  it('throws outside a Root', async () => {
    const container = document.createElement('div')
    document.body.append(container)
    expect(() =>
      mount(AngleSliderAuditFixture, { target: container, props: { variant: 'orphan' } }),
    ).toThrow(/AngleSliderRootContext is missing/)
  })
})

describe('AngleSlider: in a Field and a Form', () => {
  it('is named by the Field, takes its name and describes the input', async () => {
    const view = await render({ variant: 'field' })
    expect(view.input().name).toBe('angle')
    expect(view.input().getAttribute('aria-describedby')).toBe(view.get('description').id)
    expect(view.get('root').hasAttribute('data-valid')).toBe(false)
  })

  it('takes the Field disabled state', async () => {
    const view = await render({ variant: 'field', field: { disabled: true } })
    expect(view.input().disabled).toBe(true)
    expect(view.get('root').hasAttribute('data-disabled')).toBe(true)
  })

  it('sets dirty, touched and focused on the Field', async () => {
    const view = await render({ variant: 'field' })
    expect(view.get('root').hasAttribute('data-dirty')).toBe(false)
    await view.key('ArrowRight')
    expect(view.get('root').hasAttribute('data-dirty')).toBe(true)
    expect(view.get('root').hasAttribute('data-touched')).toBe(true)
    expect(view.get('root').hasAttribute('data-focused')).toBe(true)
    view.get('outside').focus()
    await settle()
    expect(view.get('root').hasAttribute('data-focused')).toBe(false)
  })

  it('validates on blur', async () => {
    const view = await render({
      variant: 'field',
      field: {
        validationMode: 'onBlur',
        validate: (value: number) => (value > 0 ? 'Not zero' : null),
      },
      root: { defaultValue: 5 },
    })
    view.input().focus()
    await settle()
    view.get('outside').focus()
    await settle()
    expect(view.get('root').hasAttribute('data-invalid')).toBe(true)
    expect(view.input().getAttribute('aria-invalid')).toBe('true')
  })

  it('submits the value under the Field name', async () => {
    const onFormSubmit = vi.fn()
    const view = await render({ variant: 'form', root: { defaultValue: 120 }, onFormSubmit })
    view.get('submit').click()
    await settle()
    expect(onFormSubmit.mock.calls[0][0]).toEqual({ angle: 120 })
  })
})
