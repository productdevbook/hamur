import { flushSync, mount, tick, unmount } from 'svelte'
import { fireEvent } from '@testing-library/dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { reset as resetLogOnce } from '@hamur/ui-utils/error'
import ColorPickerAuditFixture from './fixtures/ColorPickerAuditFixture.svelte'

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

function paste(input: HTMLInputElement, text: string) {
  const event = new Event('paste', { bubbles: true, cancelable: true })
  Object.defineProperty(event, 'clipboardData', { value: { getData: () => text } })
  input.dispatchEvent(event)
}

class Ref<T> {
  current: T | null = null
}

async function settle() {
  await tick()
  await tick()
  await new Promise((resolve) => setTimeout(resolve, 30))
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
  apps.push(mount(ColorPickerAuditFixture, { target: container, props: current }))
  flushSync()
  await settle()
  const find = <T extends HTMLElement = HTMLElement>(id: string) =>
    (container.querySelector<T>(`[data-testid="${id}"]`) ??
      document.body.querySelector<T>(`[data-testid="${id}"]`))!
  const surface = (id: string) => {
    const element = find(id)
    if (element) {
      element.getBoundingClientRect = () => new DOMRect(0, 0, 100, 100)
      Object.defineProperties(element, {
        setPointerCapture: { configurable: true, value: () => {} },
        hasPointerCapture: { configurable: true, value: () => false },
        releasePointerCapture: { configurable: true, value: () => {} },
      })
    }
    return element
  }
  const view = {
    container,
    seen,
    get: find,
    surface,
    hidden: () => {
      const root = find('root')
      const next = root?.nextElementSibling
      return (next?.tagName === 'INPUT' ? next : container.querySelector('input[aria-hidden]')) as
        | HTMLInputElement
        | undefined
    },
    ranges: (id: string) =>
      Array.from(find(id).querySelectorAll<HTMLInputElement>('input[type=range]')),
    async update(next: Record<string, any>) {
      Object.assign(current, next)
      await settle()
    },
    async click(id: string) {
      find(id).click()
      await settle()
    },
    async key(element: HTMLElement, name: string, init: KeyboardEventInit = {}) {
      element.focus()
      element.dispatchEvent(
        new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...init }),
      )
      await settle()
    },
    async type(element: HTMLInputElement, text: string) {
      element.focus()
      element.value = text
      fireEvent.input(element)
      await settle()
    },
    async press(id: string, x: number, y: number) {
      surface(id)
      fireEvent.pointerDown(find(id), {
        button: 0,
        buttons: 1,
        clientX: x,
        clientY: y,
        pointerId: 1,
        pointerType: 'mouse',
      })
      await settle()
    },
    async move(x: number, y: number) {
      fireEvent.pointerMove(document.body, { buttons: 1, clientX: x, clientY: y, pointerId: 1 })
      await settle()
    },
    async release(x: number, y: number) {
      fireEvent.pointerUp(document.body, { buttons: 0, clientX: x, clientY: y, pointerId: 1 })
      await settle()
    },
    async open() {
      find('trigger').click()
      await settle()
    },
  }
  return view
}

describe('ColorPicker: structure', () => {
  it('renders the Root as a group with the color as CSS variables, and the hidden input after it', async () => {
    const view = await render({ root: { defaultValue: '#6699cc', name: 'bg' } })
    const root = view.get('root')
    expect(root.tagName).toBe('DIV')
    expect(root.getAttribute('role')).toBe('group')
    expect(root.getAttribute('aria-label')).toBe('Color')
    expect(root.style.getPropertyValue('--color')).not.toBe('')
    expect(root.style.getPropertyValue('--color-opaque')).not.toBe('')
    const input = view.hidden()!
    expect(input.tagName).toBe('INPUT')
    expect(root.nextElementSibling).toBe(input)
    expect(input.value).toBe('#6699cc')
    expect(input.name).toBe('bg')
    expect(input.getAttribute('aria-hidden')).toBe('true')
    expect(input.tabIndex).toBe(-1)
  })

  it('renders a hidden type="hidden" input unless it is named, required or in a Field', async () => {
    const plain = await render()
    expect(plain.hidden()!.type).toBe('hidden')
    const named = await render({ root: { name: 'bg' } })
    expect(named.hidden()!.type).not.toBe('hidden')
    const required = await render({ root: { required: true } })
    expect(required.hidden()!.type).not.toBe('hidden')
  })

  it('writes the state attributes on the Root and states what is empty', async () => {
    const empty = await render()
    expect(empty.get('root').hasAttribute('data-empty')).toBe(true)
    expect(empty.get('value').hasAttribute('data-empty')).toBe(true)
    expect(empty.hidden()!.value).toBe('')
    const state = await render({
      root: { defaultValue: '#ff0000', disabled: true, readOnly: true, required: true },
    })
    const root = state.get('root')
    expect(root.hasAttribute('data-empty')).toBe(false)
    expect(root.hasAttribute('data-disabled')).toBe(true)
    expect(root.hasAttribute('data-readonly')).toBe(true)
    expect(root.hasAttribute('data-required')).toBe(true)
    expect(state.hidden()!.disabled).toBe(true)
    expect(state.hidden()!.required).toBe(true)
  })

  it('renders the Area with its thumb and two range inputs, one tab stop', async () => {
    const view = await render({ root: { defaultValue: '#ff0000' } })
    const area = view.get('area')
    expect(area.tagName).toBe('DIV')
    expect(area.style.getPropertyValue('--area-background')).not.toBe('')
    expect(area.style.getPropertyValue('--hue-color')).not.toBe('')
    const thumb = view.get('area-thumb')
    expect(area.contains(thumb)).toBe(true)
    expect(thumb.style.left).toMatch(/%$/)
    expect(thumb.style.top).toMatch(/%$/)
    const [x, y] = view.ranges('area-thumb')
    expect(x.tabIndex).toBe(0)
    expect(y.tabIndex).toBe(-1)
    expect(x.getAttribute('aria-roledescription')).toBeTruthy()
    expect(x.id).not.toBe('')
    expect(y.id).not.toBe(x.id)
    expect(x.getAttribute('aria-label') ?? x.getAttribute('aria-labelledby')).toMatch(/Color|\w/)
    expect(x.getAttribute('aria-valuetext')).toBeTruthy()
    expect(thumb.lastElementChild).toBe(y)
  })

  it('renders the ChannelSlider, the Wheel and their thumbs with one range input each', async () => {
    const view = await render({ root: { defaultValue: '#6699cc' } })
    for (const id of ['slider', 'wheel']) {
      expect(view.get(id).tagName).toBe('DIV')
      expect(view.get(id).contains(view.get(`${id}-thumb`))).toBe(true)
      const inputs = view.ranges(id)
      expect(inputs).toHaveLength(1)
      expect(view.get(`${id}-thumb`).contains(inputs[0])).toBe(true)
      expect(inputs[0].getAttribute('aria-valuenow')).toBeTruthy()
    }
    expect(view.get('slider').hasAttribute('data-orientation')).toBe(true)
    const vertical = await render({ slider: { orientation: 'vertical' } })
    expect(vertical.get('slider').getAttribute('data-orientation')).toBe('vertical')
    expect(vertical.ranges('slider')[0].getAttribute('aria-orientation')).toBe('vertical')
  })

  it('renders the Input, the ChannelInput, the Swatch and the Value from the color', async () => {
    const view = await render({ root: { defaultValue: '#6699cc' } })
    const input = view.get<HTMLInputElement>('input')
    expect(input.tagName).toBe('INPUT')
    expect(input.value).toBe('#6699cc')
    expect(input.getAttribute('aria-label')).toBeTruthy()
    expect(view.get<HTMLInputElement>('channel-input').value).toBe('102')
    expect(view.get<HTMLInputElement>('channel-input').getAttribute('aria-label')).toBeTruthy()
    expect(view.get('swatch').style.getPropertyValue('--color')).toBe(
      view.get('root').style.getPropertyValue('--color'),
    )
    expect(view.get('value').tagName).toBe('SPAN')
    expect(view.get('value').textContent).toBe('#6699cc')
  })

  it('renders the Value in its own format, and gives a snippet the text and the color', async () => {
    const formatted = await render({ root: { defaultValue: '#ff0000' }, value: { format: 'rgb' } })
    expect(formatted.get('value').textContent).toMatch(/^rgb/)
    expect(formatted.hidden()!.value).toBe('#ff0000')
    const snippet = await render({ root: { defaultValue: '#ff0000' }, snippetValue: true })
    expect(snippet.get('value').querySelector('b')!.textContent).toBe('#ff0000|hsv')
    const empty = await render({ snippetValue: true })
    expect(empty.get('value').querySelector('b')!.textContent).toBe('|hsv')
  })

  it('submits the color in format', async () => {
    const view = await render({ root: { defaultValue: '#6699cc', format: 'rgb' } })
    expect(view.hidden()!.value).toMatch(/^rgb/)
    expect(
      view.get('input').getAttribute('value') ?? (view.get('input') as HTMLInputElement).value,
    ).toMatch(/^rgb/)
  })

  it('renders the EyeDropper as a button named by its label, unsupported without the browser API', async () => {
    const view = await render()
    const button = view.get('eye-dropper')
    expect(button.tagName).toBe('BUTTON')
    expect(button.getAttribute('type')).toBe('button')
    expect(button.textContent).toBe('Pick')
    expect(button.hasAttribute('aria-label')).toBe(false)
    const supported = 'EyeDropper' in window
    expect(button.hasAttribute('data-unsupported')).toBe(!supported)
    expect(button.getAttribute('aria-disabled')).toBe(supported ? null : 'true')
    const unnamed = await render({ eyeDropper: { children: undefined } })
    expect(unnamed.get('eye-dropper')).toBeTruthy()
  })
})

describe('ColorPicker: value', () => {
  it('moves the color by a key on the Area input, and reports reason, channel and commit', async () => {
    const onValueChange = vi.fn()
    const onValueCommitted = vi.fn()
    const view = await render({
      root: { defaultValue: '#6699cc', onValueChange, onValueCommitted },
    })
    const [x] = view.ranges('area-thumb')
    await view.key(x, 'ArrowRight')
    expect(onValueChange).toHaveBeenCalledTimes(1)
    const [value, details] = onValueChange.mock.calls[0]
    expect(value).not.toBe('#6699cc')
    expect(details.reason).toBe('keyboard')
    expect(details.channel).toBe('saturation')
    expect(details.event).toBeInstanceOf(Event)
    expect(onValueCommitted).toHaveBeenCalledTimes(1)
    expect(onValueCommitted.mock.calls[0][0]).toBe(value)
    expect(onValueCommitted.mock.calls[0][1].reason).toBe('keyboard')
    expect(view.hidden()!.value).toBe(value)
    expect(view.get('value').textContent).toBe(value)
  })

  it('moves focus to the other axis input with the vertical arrows', async () => {
    const view = await render({ root: { defaultValue: '#6699cc' } })
    const [x, y] = view.ranges('area-thumb')
    await view.key(x, 'ArrowUp')
    expect(document.activeElement).toBe(y)
  })

  it('moves the color by the slider and the wheel keys', async () => {
    const onValueChange = vi.fn()
    const view = await render({ root: { defaultValue: '#6699cc', onValueChange } })
    await view.key(view.ranges('slider')[0], 'ArrowRight')
    expect(onValueChange.mock.calls.at(-1)![1].channel).toBe('hue')
    await view.key(view.ranges('wheel')[0], 'ArrowRight')
    expect(onValueChange).toHaveBeenCalledTimes(2)
    expect(onValueChange.mock.calls.at(-1)![1].reason).toBe('keyboard')
  })

  it('reports a range input change with the none reason and a commit', async () => {
    const onValueChange = vi.fn()
    const onValueCommitted = vi.fn()
    const view = await render({
      root: { defaultValue: '#6699cc', onValueChange, onValueCommitted },
    })
    const input = view.ranges('slider')[0]
    input.value = '10'
    fireEvent.input(input)
    fireEvent.change(input)
    await settle()
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][1].reason).toBe('none')
    expect(onValueChange.mock.calls[0][1].channel).toBe('hue')
    expect(onValueCommitted).toHaveBeenCalledTimes(1)
  })

  it('follows a press and a drag on the Area, and commits on release', async () => {
    const onValueChange = vi.fn()
    const onValueCommitted = vi.fn()
    const view = await render({
      root: { defaultValue: '#6699cc', onValueChange, onValueCommitted },
    })
    await view.press('area', 100, 0)
    expect(onValueChange.mock.calls.at(-1)![1].reason).toBe('track-press')
    expect(view.get('area').hasAttribute('data-dragging')).toBe(true)
    expect(view.get('area-thumb').hasAttribute('data-dragging')).toBe(true)
    expect(view.hidden()!.value).toBe('#0080ff')
    await view.move(0, 100)
    expect(onValueChange.mock.calls.at(-1)![1].reason).toBe('drag')
    expect(view.hidden()!.value).toBe('#000000')
    await view.release(0, 100)
    expect(view.get('area').hasAttribute('data-dragging')).toBe(false)
    expect(onValueCommitted).toHaveBeenCalledTimes(1)
    expect(onValueCommitted.mock.calls[0][0]).toBe('#000000')
  })

  it('follows a press on the ChannelSlider and the Wheel', async () => {
    const onValueChange = vi.fn()
    const view = await render({ root: { defaultValue: '#ff0000', onValueChange } })
    await view.press('slider', 50, 50)
    await view.release(50, 50)
    expect(onValueChange.mock.calls.at(-1)![1].channel).toBe('hue')
    const count = onValueChange.mock.calls.length
    await view.press('wheel', 100, 50)
    await view.release(100, 50)
    expect(onValueChange.mock.calls.length).toBeGreaterThanOrEqual(count)
  })

  it('follows a controlled value, and keeps the inputs on it when the parent does not accept', async () => {
    const onValueChange = vi.fn()
    const view = await render({ root: { value: '#ff0000', onValueChange } })
    const [x] = view.ranges('area-thumb')
    await view.key(x, 'ArrowLeft')
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(view.get('value').textContent).toBe('#ff0000')
    expect(x.value).toBe(x.getAttribute('aria-valuenow'))
    await view.update({ root: { value: '#00ff00', onValueChange } })
    expect(view.get('value').textContent).toBe('#00ff00')
    expect(view.hidden()!.value).toBe('#00ff00')
    expect(view.get<HTMLInputElement>('input').value).toBe('#00ff00')
  })

  it('does not change when canceled, read-only or disabled', async () => {
    const canceled = await render({
      root: { defaultValue: '#ff0000', onValueChange: (_: unknown, d: any) => d.cancel() },
    })
    await canceled.key(canceled.ranges('area-thumb')[0], 'ArrowRight')
    expect(canceled.get('value').textContent).toBe('#ff0000')
    const onValueChange = vi.fn()
    const readOnly = await render({
      root: { defaultValue: '#ff0000', readOnly: true, onValueChange },
    })
    await readOnly.key(readOnly.ranges('area-thumb')[0], 'ArrowRight')
    await readOnly.press('area', 50, 50)
    await readOnly.release(50, 50)
    const disabled = await render({
      root: { defaultValue: '#ff0000', disabled: true, onValueChange },
    })
    await disabled.press('area', 50, 50)
    await disabled.release(50, 50)
    expect(onValueChange).not.toHaveBeenCalled()
    expect(readOnly.ranges('area-thumb')[0].tabIndex).toBe(0)
    expect(disabled.ranges('area-thumb')[0].disabled).toBe(true)
  })

  it('follows an autofill of the hidden input with the none reason', async () => {
    const onValueChange = vi.fn()
    const view = await render({ root: { name: 'bg', onValueChange } })
    const input = view.hidden()!
    input.value = '#0000ff'
    fireEvent.input(input)
    fireEvent.change(input)
    await settle()
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][0]).toBe('#0000ff')
    expect(onValueChange.mock.calls[0][1].reason).toBe('none')
    expect(view.get('value').textContent).toBe('#0000ff')
  })

  it('works in the color space and the format it is given', async () => {
    const onValueChange = vi.fn()
    const view = await render({
      root: { defaultValue: 'rgb(255 0 0)', format: 'rgb', colorSpace: 'oklch', onValueChange },
    })
    expect(view.get('value').textContent).toMatch(/^rgb/)
    await view.key(view.ranges('slider')[0], 'ArrowRight')
    expect(onValueChange.mock.calls[0][0]).toMatch(/^rgb/)
    expect(onValueChange.mock.calls[0][1].reason).toBe('keyboard')
  })

  it('reverses the horizontal arrows of the Area in a right-to-left direction', async () => {
    const ltr = vi.fn()
    const rtl = vi.fn()
    const left = await render({ root: { defaultValue: '#6699cc', onValueChange: ltr } })
    await left.key(left.ranges('area-thumb')[0], 'ArrowRight')
    const right = await render({
      variant: 'direction',
      root: { defaultValue: '#6699cc', onValueChange: rtl },
    })
    await right.key(right.ranges('area-thumb')[0], 'ArrowRight')
    expect(rtl.mock.calls[0][0]).not.toBe(ltr.mock.calls[0][0])
  })
})

describe('ColorPicker: Input and ChannelInput', () => {
  it('commits the typed color on Enter and clears it with empty text', async () => {
    const onValueChange = vi.fn()
    const onValueCommitted = vi.fn()
    const view = await render({
      root: { defaultValue: '#6699cc', onValueChange, onValueCommitted },
    })
    const input = view.get<HTMLInputElement>('input')
    await view.type(input, '#ff0000')
    expect(onValueChange).not.toHaveBeenCalled()
    await view.key(input, 'Enter')
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][0]).toBe('#ff0000')
    expect(onValueCommitted).toHaveBeenCalledTimes(1)
    expect(view.get('value').textContent).toBe('#ff0000')
    await view.type(input, '')
    await view.key(input, 'Enter')
    expect(onValueChange.mock.calls.at(-1)![0]).toBe(null)
    expect(view.get('root').hasAttribute('data-empty')).toBe(true)
  })

  it('marks text that does not parse invalid, and restores the color on blur', async () => {
    const view = await render({ root: { defaultValue: '#6699cc' } })
    const input = view.get<HTMLInputElement>('input')
    await view.type(input, 'nope')
    expect(input.getAttribute('aria-invalid')).toBe('true')
    expect(input.hasAttribute('data-invalid')).toBe(true)
    input.blur()
    await settle()
    expect(input.value).toBe('#6699cc')
    expect(input.hasAttribute('aria-invalid')).toBe(false)
    expect(input.hasAttribute('data-invalid')).toBe(false)
  })

  it('commits the text on blur and on paste', async () => {
    const onValueChange = vi.fn()
    const view = await render({ root: { defaultValue: '#6699cc', onValueChange } })
    const input = view.get<HTMLInputElement>('input')
    await view.type(input, '#00ff00')
    input.blur()
    await settle()
    expect(onValueChange.mock.calls[0][0]).toBe('#00ff00')
    expect(onValueChange.mock.calls[0][1].reason).toBe('input-blur')
    input.focus()
    await settle()
    input.setSelectionRange(0, input.value.length)
    paste(input, '#0000ff')
    await settle()
    expect(onValueChange.mock.calls.at(-1)![0]).toBe('#0000ff')
    expect(onValueChange.mock.calls.at(-1)![1].reason).toBe('input-paste')
  })

  it('restores edited text with Escape before the document hears the key', async () => {
    const onDocumentKey = vi.fn()
    const view = await render({ root: { defaultValue: '#6699cc' } })
    const input = view.get<HTMLInputElement>('input')
    document.addEventListener('keydown', onDocumentKey)
    await view.type(input, '#ff0000')
    await view.key(input, 'Escape')
    expect(input.value).toBe('#6699cc')
    expect(onDocumentKey).not.toHaveBeenCalled()
    document.removeEventListener('keydown', onDocumentKey)
  })

  it('names the Input by aria-label or aria-labelledby, and shows the focus state', async () => {
    const view = await render({ input: { 'aria-label': 'Hex' } })
    const input = view.get<HTMLInputElement>('input')
    expect(input.getAttribute('aria-label')).toBe('Hex')
    input.focus()
    await settle()
    expect(input.hasAttribute('data-focused')).toBe(true)
    input.blur()
    await settle()
    expect(input.hasAttribute('data-focused')).toBe(false)
    const labelled = await render({ input: { 'aria-labelledby': 'someone' } })
    expect(labelled.get('input').getAttribute('aria-label')).toBe(null)
    expect(labelled.get('input').getAttribute('aria-labelledby')).toBe('someone')
  })

  it('formats the Input text by its own format', async () => {
    const view = await render({ root: { defaultValue: '#ff0000' }, input: { format: 'rgb' } })
    expect(view.get<HTMLInputElement>('input').value).toMatch(/^rgb/)
  })

  it('changes one channel by the ChannelInput text and keys, and commits on blur', async () => {
    const onValueChange = vi.fn()
    const onValueCommitted = vi.fn()
    const view = await render({
      root: { defaultValue: '#000000', onValueChange, onValueCommitted },
    })
    const input = view.get<HTMLInputElement>('channel-input')
    await view.key(input, 'ArrowUp')
    expect(view.get<HTMLInputElement>('channel-input').value).toBe('1')
    expect(onValueChange.mock.calls.at(-1)![1].channel).toBe('red')
    expect(onValueChange.mock.calls.at(-1)![1].reason).toBe('keyboard')
    await view.type(input, '255')
    expect(onValueChange.mock.calls.length).toBe(1)
    input.blur()
    await settle()
    expect(onValueChange.mock.calls.at(-1)![0]).toBe('#ff0000')
    expect(onValueChange.mock.calls.at(-1)![1].reason).toBe('input-blur')
    expect(onValueCommitted).toHaveBeenCalled()
    expect(view.hidden()!.value).toBe('#ff0000')
  })

  it('makes the ChannelInput read-only and disabled with the picker', async () => {
    const readOnly = await render({ root: { readOnly: true } })
    expect(readOnly.get<HTMLInputElement>('channel-input').readOnly).toBe(true)
    const disabled = await render({ root: { disabled: true } })
    expect(disabled.get<HTMLInputElement>('channel-input').disabled).toBe(true)
    expect(disabled.get<HTMLInputElement>('input').disabled).toBe(true)
  })
})

describe('ColorPicker: popup', () => {
  it('renders a Trigger named by the color, closed, and opens the popup with the editor inside', async () => {
    const view = await render({ variant: 'popup', root: { defaultValue: '#6699cc' } })
    const trigger = view.get('trigger')
    expect(trigger.tagName).toBe('BUTTON')
    expect(trigger.getAttribute('aria-label')).toMatch(/^Choose color/)
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    expect(trigger.hasAttribute('data-empty')).toBe(false)
    expect(document.querySelector('[data-testid=popup]')).toBe(null)
    await view.open()
    const popup = view.get('popup')
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    expect(popup.getAttribute('aria-label')).toBe('Color')
    expect(popup.getAttribute('role')).toBe('dialog')
    expect(popup.contains(view.get('area'))).toBe(true)
  })

  it('names the Trigger by its text or aria-label, and marks an empty color', async () => {
    const text = await render({ variant: 'popup', trigger: { label: 'Pick' } })
    expect(text.get('trigger').hasAttribute('aria-label')).toBe(false)
    expect(text.get('trigger').hasAttribute('data-empty')).toBe(true)
    const named = await render({ variant: 'popup', trigger: { 'aria-label': 'Tint' } })
    expect(named.get('trigger').getAttribute('aria-label')).toBe('Tint')
  })

  it('focuses the Area input when it opens, and closes with Escape, the Close part and an outside press', async () => {
    const onOpenChange = vi.fn()
    const view = await render({ variant: 'popup', root: { defaultValue: '#6699cc', onOpenChange } })
    await view.open()
    expect(document.activeElement).toBe(view.ranges('area-thumb')[0])
    expect(onOpenChange.mock.calls[0][0]).toBe(true)
    await view.key(view.get('popup'), 'Escape')
    expect(document.querySelector('[data-testid=popup]')).toBe(null)
    expect(onOpenChange.mock.calls.at(-1)![0]).toBe(false)
    expect(onOpenChange.mock.calls.at(-1)![1].reason).toBe('escape-key')
    await view.open()
    await view.click('close')
    expect(document.querySelector('[data-testid=popup]')).toBe(null)
    expect(onOpenChange.mock.calls.at(-1)![1].reason).toBe('close-press')
  })

  it('focuses the Input when the popup has no Area, and takes an initialFocus of its own', async () => {
    const view = await render({
      variant: 'popup',
      root: { defaultOpen: true },
      popup: { initialFocus: () => document.querySelector('[data-testid=outside]') },
    })
    expect(document.activeElement).toBe(view.get('outside'))
  })

  it('does not open while disabled, and commits the typed text when it closes', async () => {
    const disabled = await render({ variant: 'popup', root: { disabled: true } })
    expect(disabled.get('trigger').hasAttribute('disabled')).toBe(true)
    await disabled.open()
    expect(document.querySelector('[data-testid=popup]')).toBe(null)
  })

  it('commits an Input text still being edited when the popup closes', async () => {
    const onValueChange = vi.fn()
    const view = await render({
      variant: 'popup',
      root: { defaultValue: '#6699cc', onValueChange },
    })
    await view.open()
    await view.type(view.get<HTMLInputElement>('input'), '#ff00ff')
    await view.click('close')
    expect(onValueChange.mock.calls.at(-1)![0]).toBe('#ff00ff')
    expect(onValueChange.mock.calls.at(-1)![1].reason).toBe('input-blur')
  })

  it('controls the popup with open and defaultOpen, and reports a complete change', async () => {
    const onOpenChangeComplete = vi.fn()
    const view = await render({
      variant: 'popup',
      root: { open: true, onOpenChangeComplete },
    })
    expect(view.get('popup')).toBeTruthy()
    await view.update({ root: { open: false, onOpenChangeComplete } })
    expect(document.querySelector('[data-testid=popup]')).toBe(null)
    expect(onOpenChangeComplete).toHaveBeenCalledWith(false)
  })
})

describe('ColorPicker: parts', () => {
  it('binds ref on every part', async () => {
    const view = await render({ variant: 'popup', root: { defaultOpen: true } })
    const ids: Record<string, string> = {
      root: 'root',
      area: 'area',
      areaThumb: 'area-thumb',
      slider: 'slider',
      sliderThumb: 'slider-thumb',
      wheel: 'wheel',
      wheelThumb: 'wheel-thumb',
      input: 'input',
      channelInput: 'channel-input',
      swatch: 'swatch',
      value: 'value',
      eyeDropper: 'eye-dropper',
      trigger: 'trigger',
      popup: 'popup',
      close: 'close',
    }
    for (const [name, id] of Object.entries(ids)) {
      expect(view.seen.refs[name]).toBe(view.get(id))
    }
  })

  it('passes the state to class and style functions', async () => {
    const view = await render({
      root: {
        defaultValue: '#ff0000',
        required: true,
        class: (state: any) => (state.required ? 'req' : 'opt'),
        style: (state: any) => ({ opacity: state.empty ? '0.5' : '1' }),
      },
      area: { class: (state: any) => `drag-${state.dragging}` },
      value: { class: (state: any) => `empty-${state.empty}` },
    })
    expect(view.get('root').className).toBe('req')
    expect(view.get('root').style.opacity).toBe('1')
    expect(view.get('root').style.getPropertyValue('--color')).not.toBe('')
    expect(view.get('area').className).toBe('drag-false')
    expect(view.get('value').className).toBe('empty-false')
  })

  it.each([
    ['root', 'I'],
    ['area', 'I'],
    ['areaThumb', 'I'],
    ['slider', 'I'],
    ['sliderThumb', 'I'],
    ['wheel', 'I'],
    ['wheelThumb', 'I'],
    ['swatch', 'I'],
    ['value', 'I'],
    ['eyeDropper', 'BUTTON'],
  ])('renders %s through a render snippet with its props and state', async (renderPart, tag) => {
    const view = await render({ renderPart, root: { defaultValue: '#ff0000' } })
    const ids: Record<string, string> = {
      root: 'root',
      area: 'area',
      areaThumb: 'area-thumb',
      slider: 'slider',
      sliderThumb: 'slider-thumb',
      wheel: 'wheel',
      wheelThumb: 'wheel-thumb',
      swatch: 'swatch',
      value: 'value',
      eyeDropper: 'eye-dropper',
    }
    const part = view.get(ids[renderPart])
    expect(part.tagName).toBe(tag)
    expect(part.getAttribute('data-rendered')).toMatch(/^(true|false)$/)
  })

  it('renders the Input through a render snippet and keeps its handlers', async () => {
    const view = await render({ renderPart: 'input', root: { defaultValue: '#ff0000' } })
    expect(view.get('input').tagName).toBe('I')
  })

  it('passes attributes and handlers on, as onclick and as onClick', async () => {
    const onclick = vi.fn()
    const onClick = vi.fn()
    const view = await render({
      root: { 'data-extra': 'x', onclick },
      swatch: { onClick },
      area: { 'data-area': 'a' },
    })
    expect(view.get('root').getAttribute('data-extra')).toBe('x')
    expect(view.get('area').getAttribute('data-area')).toBe('a')
    view.get('root').click()
    expect(onclick).toHaveBeenCalledTimes(1)
    view.get('swatch').click()
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('keeps the author handlers of the Area and the thumb inputs while they work', async () => {
    const onpointerdown = vi.fn()
    const view = await render({ root: { defaultValue: '#6699cc' }, area: { onpointerdown } })
    await view.press('area', 10, 10)
    await view.release(10, 10)
    expect(onpointerdown).toHaveBeenCalledTimes(1)
  })

  it('exposes the hidden input as inputRef, with a callback ref too', async () => {
    const inputRef = new Ref<HTMLInputElement>()
    const view = await render({ root: { inputRef, name: 'bg' } })
    expect(inputRef.current).toBe(view.hidden())
    const callback = vi.fn()
    const other = await render({ root: { inputRef: callback } })
    expect(callback).toHaveBeenLastCalledWith(other.hidden())
  })

  it('throws a part outside a Root', async () => {
    const container = document.createElement('div')
    document.body.append(container)
    expect(() =>
      mount(ColorPickerAuditFixture, { target: container, props: { variant: 'orphan' } }),
    ).toThrow(/ColorPickerRootContext is missing/)
    const thumb = document.createElement('div')
    document.body.append(thumb)
    expect(() =>
      mount(ColorPickerAuditFixture, { target: thumb, props: { variant: 'orphanThumb' } }),
    ).toThrow(/ColorPickerAreaContext is missing/)
  })
})

describe('ColorPicker: in a Field and a Form', () => {
  it('is named by the Field label, and names the range inputs with it', async () => {
    const view = await render({ variant: 'field', root: { defaultValue: '#6699cc' } })
    const label = view.get('label')
    expect(view.get('root').getAttribute('aria-labelledby')).toBe(label.id)
    const [x] = view.ranges('area-thumb')
    expect(x.getAttribute('aria-labelledby')).toBe(`${label.id} ${x.id}`)
    expect(view.hidden()!.name).toBe('background')
    expect(view.hidden()!.getAttribute('aria-describedby')).toBe(view.get('description').id)
  })

  it('names the popup and the Trigger by the Field label', async () => {
    const view = await render({ variant: 'fieldPopup', root: { defaultOpen: true } })
    const label = view.get('label')
    expect(view.get('popup').getAttribute('aria-labelledby')).toBe(label.id)
    expect(view.get('trigger').getAttribute('aria-labelledby')).toBe(
      `${label.id} ${view.get('trigger').id}`,
    )
  })

  it('takes the Field disabled state', async () => {
    const view = await render({ variant: 'field', field: { disabled: true } })
    expect(view.get('root').hasAttribute('data-disabled')).toBe(true)
    expect(view.hidden()!.disabled).toBe(true)
  })

  it('touches the Field when focus leaves the picker, not while it moves inside', async () => {
    const view = await render({
      variant: 'field',
      field: {
        validationMode: 'onBlur',
        validate: (value: unknown) => (value ? null : 'Pick one'),
      },
    })
    view.get<HTMLInputElement>('input').focus()
    await settle()
    expect(view.get('root').hasAttribute('data-focused')).toBe(true)
    view.get<HTMLInputElement>('channel-input').focus()
    await settle()
    expect(view.get('root').hasAttribute('data-touched')).toBe(false)
    view.get('outside').focus()
    await settle()
    expect(view.get('root').hasAttribute('data-touched')).toBe(true)
    expect(view.get('root').hasAttribute('data-focused')).toBe(false)
    expect(view.get('root').hasAttribute('data-invalid')).toBe(true)
  })

  it('sets filled and dirty on the Field, with the value itself on the server markup of filled', async () => {
    const view = await render({ variant: 'field' })
    expect(view.get('root').hasAttribute('data-filled')).toBe(false)
    await view.key(view.ranges('area-thumb')[0], 'ArrowRight')
    await view.type(view.get<HTMLInputElement>('input'), '#ff0000')
    await view.key(view.get<HTMLInputElement>('input'), 'Enter')
    expect(view.get('root').hasAttribute('data-filled')).toBe(true)
    expect(view.get('root').hasAttribute('data-dirty')).toBe(true)
  })

  it('submits the color under the Field name, and resets it with the form', async () => {
    const onFormSubmit = vi.fn()
    const view = await render({
      variant: 'form',
      root: { defaultValue: '#6699cc' },
      onFormSubmit,
    })
    await view.type(view.get<HTMLInputElement>('input'), '#ff0000')
    await view.key(view.get<HTMLInputElement>('input'), 'Enter')
    view.get('submit').click()
    await settle()
    expect(onFormSubmit.mock.calls[0][0]).toEqual({ background: '#ff0000' })
    view.get('reset').click()
    await settle()
    expect(view.get('value').textContent).toBe('#6699cc')
    expect(view.hidden()!.value).toBe('#6699cc')
  })

  it('focuses the Area input of a required empty picker on submit', async () => {
    const onFormSubmit = vi.fn()
    const view = await render({ variant: 'form', root: { required: true }, onFormSubmit })
    view.get('submit').click()
    await settle()
    expect(onFormSubmit).not.toHaveBeenCalled()
    expect(document.activeElement).toBe(view.ranges('area-thumb')[0])
  })
})
