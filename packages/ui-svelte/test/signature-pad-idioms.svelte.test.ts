import { flushSync, mount, tick, unmount } from 'svelte'
import { fireEvent } from '@testing-library/dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { reset as resetLogOnce } from '@hamur/ui-utils/error'
import SignaturePadAuditFixture from './fixtures/SignaturePadAuditFixture.svelte'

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

const STROKE = {
  points: [
    { x: 10, y: 20, pressure: 0.5 },
    { x: 40, y: 25, pressure: 0.6 },
    { x: 80, y: 15, pressure: 0.4 },
  ],
  pointerType: 'mouse',
}

class Ref<T> {
  current: T | null = null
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
  apps.push(mount(SignaturePadAuditFixture, { target: container, props: current }))
  flushSync()
  await settle()
  const get = <T extends HTMLElement = HTMLElement>(id: string) =>
    container.querySelector<T>(`[data-testid="${id}"]`)!
  const control = get('control')
  if (control) {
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
    hidden: () => container.querySelector<HTMLInputElement>('input')!,
    paths: () => container.querySelectorAll('[data-testid="strokes"] path').length,
    async update(next: Record<string, any>) {
      Object.assign(current, next)
      await settle()
    },
    async draw() {
      fireEvent.pointerDown(get('control'), {
        button: 0,
        buttons: 1,
        clientX: 10,
        clientY: 20,
        pointerId: 1,
        pressure: 0.5,
      })
      await settle()
      fireEvent.pointerMove(document.body, {
        buttons: 1,
        clientX: 40,
        clientY: 25,
        pointerId: 1,
        pressure: 0.5,
      })
      fireEvent.pointerMove(document.body, {
        buttons: 1,
        clientX: 80,
        clientY: 15,
        pointerId: 1,
        pressure: 0.5,
      })
      await settle()
      fireEvent.pointerUp(document.body, { buttons: 0, clientX: 80, clientY: 15, pointerId: 1 })
      await settle()
    },
    async click(id: string) {
      get(id).click()
      await settle()
    },
    async key(name: string, init: KeyboardEventInit = {}) {
      get('control').focus()
      get('control').dispatchEvent(
        new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...init }),
      )
      await settle()
    },
  }
}

describe('SignaturePad: structure', () => {
  it('renders the Control as an application with its state text last, and the hidden input and status region around it', async () => {
    const view = await render()
    const root = view.get('root')
    const control = view.get('control')
    expect(root.tagName).toBe('DIV')
    expect(control.tagName).toBe('DIV')
    expect(control.getAttribute('role')).toBe('application')
    expect(control.getAttribute('aria-roledescription')).toBeTruthy()
    expect(control.tabIndex).toBe(0)
    expect(control.style.touchAction).toBe('none')
    const text = control.lastElementChild!
    expect(text.tagName).toBe('SPAN')
    expect(text.textContent).toBe('Empty')
    expect(control.getAttribute('aria-describedby')).toBe(text.id)
    expect(text.id).not.toBe('')
    const input = root.lastElementChild as HTMLInputElement
    expect(input.tagName).toBe('INPUT')
    expect(input.getAttribute('aria-hidden')).toBe('true')
    expect(input.tabIndex).toBe(-1)
    const status = root.nextElementSibling!
    expect(status.tagName).toBe('DIV')
    expect(status.getAttribute('aria-live')).toBe('polite')
    expect(status.getAttribute('aria-atomic')).toBe('true')
    expect(status.textContent).toBe('')
  })

  it('renders the Strokes as a hidden svg and the Guide as a hidden div', async () => {
    const view = await render({ root: { defaultValue: [STROKE, STROKE] } })
    const strokes = view.get('strokes')
    expect(strokes.tagName.toLowerCase()).toBe('svg')
    expect(strokes.getAttribute('aria-hidden')).toBe('true')
    expect(strokes.getAttribute('focusable')).toBe('false')
    expect(view.paths()).toBe(2)
    expect(strokes.querySelector('path')!.getAttribute('fill')).toBe('currentColor')
    expect(strokes.querySelector('path')!.getAttribute('d')).toMatch(/^M/)
    expect(view.get('guide').tagName).toBe('DIV')
    expect(view.get('guide').getAttribute('aria-hidden')).toBe('true')
  })

  it('writes the state attributes on the Root, Control, Strokes and Guide', async () => {
    const empty = await render()
    for (const id of ['root', 'control', 'strokes', 'guide']) {
      expect(empty.get(id).hasAttribute('data-empty')).toBe(true)
      expect(empty.get(id).hasAttribute('data-filled')).toBe(false)
    }
    const filled = await render({
      root: { defaultValue: [STROKE], required: true, readOnly: true },
    })
    for (const id of ['root', 'control', 'strokes', 'guide']) {
      expect(filled.get(id).hasAttribute('data-empty')).toBe(false)
      expect(filled.get(id).hasAttribute('data-filled')).toBe(true)
      expect(filled.get(id).hasAttribute('data-required')).toBe(true)
      expect(filled.get(id).hasAttribute('data-readonly')).toBe(true)
    }
    expect(filled.get('control').lastElementChild!.textContent).toMatch(/^Signed/)
    expect(filled.get('control').lastElementChild!.textContent).toMatch(/Required/)
    const disabled = await render({ root: { disabled: true } })
    for (const id of ['root', 'control', 'strokes', 'guide']) {
      expect(disabled.get(id).hasAttribute('data-disabled')).toBe(true)
    }
    expect(disabled.get('control').hasAttribute('tabindex')).toBe(false)
    expect(disabled.get('control').getAttribute('aria-disabled')).toBe('true')
  })

  it('texts every label from labels', async () => {
    const view = await render({
      root: { labels: { roleDescription: 'Zeichenfeld', empty: 'Leer', clear: 'Löschen' } },
    })
    expect(view.get('control').getAttribute('aria-roledescription')).toBe('Zeichenfeld')
    expect(view.get('control').lastElementChild!.textContent).toBe('Leer')
    expect(view.get('clear').getAttribute('aria-label')).toBe('Löschen')
  })

  it('submits the pad through the hidden input in the chosen format', async () => {
    const view = await render({
      root: { name: 'sig', form: 'f', required: true, format: 'json', defaultValue: [STROKE] },
    })
    const input = view.hidden()
    expect(input.name).toBe('sig')
    expect(input.getAttribute('form')).toBe('f')
    expect(input.required).toBe(true)
    expect(JSON.parse(input.value)).toEqual([STROKE])
    const svg = await render({ root: { format: 'svg', defaultValue: [STROKE] } })
    expect(decodeURIComponent(svg.hidden().value)).toContain('<svg')
    const disabled = await render({ root: { disabled: true, name: 'x' } })
    expect(disabled.hidden().disabled).toBe(true)
  })
})

describe('SignaturePad: drawing', () => {
  it('draws a stroke with a pointer, reports it once and renders its path', async () => {
    const onValueChange = vi.fn()
    const view = await render({ root: { onValueChange } })
    await view.draw()
    expect(onValueChange).toHaveBeenCalledTimes(1)
    const [value, details] = onValueChange.mock.calls[0]
    expect(value).toHaveLength(1)
    expect(details.reason).toBe('draw')
    expect(details.event).toBeInstanceOf(Event)
    expect(view.paths()).toBe(1)
    expect(view.get('root').hasAttribute('data-empty')).toBe(false)
    expect(view.get('control').lastElementChild!.textContent).toMatch(/^Signed/)
    expect(document.activeElement).toBe(view.get('control'))
  })

  it('renders the stroke in progress last with data-drawing', async () => {
    const view = await render({ root: { defaultValue: [STROKE] } })
    fireEvent.pointerDown(view.get('control'), {
      button: 0,
      buttons: 1,
      clientX: 5,
      clientY: 5,
      pointerId: 1,
    })
    await settle()
    expect(view.get('root').hasAttribute('data-drawing')).toBe(true)
    expect(view.get('control').hasAttribute('data-drawing')).toBe(true)
    fireEvent.pointerMove(document.body, { buttons: 1, clientX: 30, clientY: 30, pointerId: 1 })
    await settle()
    const paths = view.get('strokes').querySelectorAll('path')
    expect(paths).toHaveLength(2)
    expect(paths[1].hasAttribute('data-drawing')).toBe(true)
    expect(paths[0].hasAttribute('data-drawing')).toBe(false)
    fireEvent.pointerUp(document.body, { buttons: 0, clientX: 30, clientY: 30, pointerId: 1 })
    await settle()
    expect(view.get('root').hasAttribute('data-drawing')).toBe(false)
    expect(view.get('strokes').querySelectorAll('path[data-drawing]')).toHaveLength(0)
  })

  it('cancels the stroke with Escape before the document hears it', async () => {
    const onValueChange = vi.fn()
    const onDocumentKey = vi.fn()
    const view = await render({ root: { onValueChange } })
    document.addEventListener('keydown', onDocumentKey)
    fireEvent.pointerDown(view.get('control'), {
      button: 0,
      buttons: 1,
      clientX: 5,
      clientY: 5,
      pointerId: 1,
    })
    await settle()
    expect(view.get('root').hasAttribute('data-drawing')).toBe(true)
    await view.key('Escape')
    expect(view.get('root').hasAttribute('data-drawing')).toBe(false)
    expect(onDocumentKey).not.toHaveBeenCalled()
    await view.key('Escape')
    expect(onDocumentKey).toHaveBeenCalledTimes(1)
    document.removeEventListener('keydown', onDocumentKey)
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('does not draw when disabled or read-only', async () => {
    const onValueChange = vi.fn()
    const disabled = await render({ root: { disabled: true, onValueChange } })
    await disabled.draw()
    const readOnly = await render({ root: { readOnly: true, onValueChange } })
    await readOnly.draw()
    expect(onValueChange).not.toHaveBeenCalled()
    expect(disabled.paths()).toBe(0)
    expect(readOnly.paths()).toBe(0)
    expect(readOnly.get('control').tabIndex).toBe(0)
  })

  it('follows a controlled value and stays when the parent does not accept the stroke', async () => {
    const onValueChange = vi.fn()
    const view = await render({ root: { value: [], onValueChange } })
    await view.draw()
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(view.paths()).toBe(0)
    await view.update({ root: { value: [STROKE, STROKE, STROKE], onValueChange } })
    expect(view.paths()).toBe(3)
    expect(view.get('root').hasAttribute('data-empty')).toBe(false)
  })

  it('does not apply a stroke when the change is canceled', async () => {
    const view = await render({
      root: { onValueChange: (_: unknown, details: any) => details.cancel() },
    })
    await view.draw()
    expect(view.paths()).toBe(0)
    expect(view.get('root').hasAttribute('data-empty')).toBe(true)
  })
})

describe('SignaturePad: Clear, Undo and Redo', () => {
  it('names the buttons and makes them unavailable while there is nothing to do', async () => {
    const view = await render()
    for (const id of ['clear', 'undo', 'redo']) {
      const button = view.get(id)
      expect(button.tagName).toBe('BUTTON')
      expect(button.getAttribute('type')).toBe('button')
      expect(button.getAttribute('aria-label')).toBeTruthy()
      expect(button.getAttribute('aria-disabled')).toBe('true')
      expect(button.hasAttribute('data-disabled')).toBe(true)
      expect(button.hasAttribute('disabled')).toBe(false)
    }
    expect(view.get('clear').getAttribute('aria-label')).toMatch(/Clear/)
  })

  it('clears, undoes and redoes with their reasons', async () => {
    const onValueChange = vi.fn()
    const view = await render({ root: { defaultValue: [STROKE, STROKE], onValueChange } })
    expect(view.get('clear').hasAttribute('aria-disabled')).toBe(false)
    await view.click('clear')
    expect(onValueChange.mock.calls.at(-1)![1].reason).toBe('clear-press')
    expect(view.paths()).toBe(0)
    expect(view.get('undo').hasAttribute('aria-disabled')).toBe(false)
    expect(view.get('clear').getAttribute('aria-disabled')).toBe('true')
    await view.click('undo')
    expect(onValueChange.mock.calls.at(-1)![1].reason).toBe('undo-press')
    expect(view.paths()).toBe(2)
    expect(view.get('redo').hasAttribute('aria-disabled')).toBe(false)
    await view.click('redo')
    expect(onValueChange.mock.calls.at(-1)![1].reason).toBe('redo-press')
    expect(view.paths()).toBe(0)
    expect(view.container.querySelector('[aria-live]')!.textContent).toBeTruthy()
  })

  it('runs Undo and Redo by their keyboard shortcuts', async () => {
    const onValueChange = vi.fn()
    const view = await render({ root: { defaultValue: [STROKE], onValueChange } })
    await view.click('clear')
    await view.key('z', { ctrlKey: true })
    expect(onValueChange.mock.calls.at(-1)![1].reason).toBe('keyboard')
    expect(view.paths()).toBe(1)
    await view.key('z', { ctrlKey: true, shiftKey: true })
    expect(view.paths()).toBe(0)
  })

  it('stays put when a button is pressed while the pad is disabled or read-only', async () => {
    const onValueChange = vi.fn()
    const view = await render({
      root: { defaultValue: [STROKE], readOnly: true, onValueChange },
    })
    expect(view.get('clear').getAttribute('aria-disabled')).toBe('true')
    await view.click('clear')
    expect(onValueChange).not.toHaveBeenCalled()
    expect(view.paths()).toBe(1)
  })

  it('keeps the button focusable while unavailable unless focusableWhenDisabled is false', async () => {
    const view = await render({ clear: { focusableWhenDisabled: false } })
    expect(view.get('clear').hasAttribute('disabled')).toBe(true)
    expect(view.get('undo').hasAttribute('disabled')).toBe(false)
  })

  it('names a button by its own aria-label and passes its handlers on', async () => {
    const onClick = vi.fn()
    const view = await render({
      root: { defaultValue: [STROKE] },
      clear: { 'aria-label': 'Wipe', onClick },
    })
    expect(view.get('clear').getAttribute('aria-label')).toBe('Wipe')
    await view.click('clear')
    expect(onClick).toHaveBeenCalledTimes(1)
  })
})

describe('SignaturePad: actionsRef', () => {
  it('exposes clear, undo, redo and the exports, and releases them on unmount', async () => {
    const actionsRef = new Ref<any>()
    const onValueChange = vi.fn()
    const view = await render({ root: { defaultValue: [STROKE], actionsRef, onValueChange } })
    const actions = actionsRef.current
    expect(Object.keys(actions)).toEqual(
      expect.arrayContaining(['clear', 'redo', 'toBlob', 'toDataURL', 'toSVG', 'undo']),
    )
    expect(Object.keys(actions)).toHaveLength(6)
    expect(actions.toSVG()).toContain('<path')
    expect(actions.clear()).toBe(true)
    expect(onValueChange.mock.calls.at(-1)![1].reason).toBe('imperative-action')
    await settle()
    expect(view.paths()).toBe(0)
    expect(actions.clear()).toBe(false)
    expect(actions.undo()).toBe(true)
    await settle()
    expect(view.paths()).toBe(1)
    expect(actions.redo()).toBe(true)
    unmount(apps.pop()!)
    expect(actionsRef.current).toBe(null)
  })
})

describe('SignaturePad: parts', () => {
  it('binds ref on every part', async () => {
    const view = await render()
    for (const id of ['root', 'control', 'strokes', 'guide', 'clear', 'undo', 'redo']) {
      expect(view.seen.refs[id]).toBe(view.get(id))
    }
  })

  it('passes the state to class and style functions', async () => {
    const view = await render({
      root: {
        defaultValue: [STROKE],
        class: (state: any) => (state.empty ? 'empty' : 'filled'),
        style: (state: any) => ({ opacity: state.readOnly ? '0.5' : '1' }),
      },
      control: { class: (state: any) => `drawing-${state.drawing}` },
    })
    expect(view.get('root').className).toBe('filled')
    expect(view.get('root').style.opacity).toBe('1')
    expect(view.get('control').className).toBe('drawing-false')
    expect(view.get('control').style.touchAction).toBe('none')
  })

  it.each(['root', 'control', 'strokes', 'guide', 'clear', 'undo', 'redo'])(
    'renders %s through a render snippet with its props and state',
    async (renderPart) => {
      const view = await render({ renderPart })
      const part = view.get(renderPart)
      expect(part.tagName).toBe(['clear', 'undo', 'redo'].includes(renderPart) ? 'BUTTON' : 'I')
      expect(part.getAttribute('data-rendered')).toMatch(/^(true|false)-/)
    },
  )

  it('passes attributes and handlers on, as onclick and as onClick', async () => {
    const onclick = vi.fn()
    const onClick = vi.fn()
    const view = await render({
      root: { 'data-extra': 'x', onclick },
      guide: { onClick },
    })
    expect(view.get('root').getAttribute('data-extra')).toBe('x')
    view.get('root').click()
    expect(onclick).toHaveBeenCalledTimes(1)
    view.get('guide').click()
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('keeps the author handlers of the Control while it draws', async () => {
    const onpointerdown = vi.fn()
    const onkeydown = vi.fn()
    const view = await render({ control: { onpointerdown, onkeydown } })
    await view.draw()
    expect(onpointerdown).toHaveBeenCalledTimes(1)
    await view.key('a')
    expect(onkeydown).toHaveBeenCalledTimes(1)
    expect(view.paths()).toBe(1)
  })

  it('does not draw when a pointerdown handler prevented the event', async () => {
    const view = await render({
      control: { onpointerdown: (event: Event) => event.preventDefault() },
    })
    await view.draw()
    expect(view.paths()).toBe(0)
  })

  it('renders parts outside a Root inert, and warns once for each', async () => {
    const view = await render({ variant: 'orphan' })
    expect(view.get('control').lastElementChild!.tagName).not.toBe('SPAN')
    expect(view.get('clear').getAttribute('aria-disabled')).toBe('true')
    await view.draw()
    expect(view.paths()).toBe(0)
    const messages = errors.splice(0).map((args) => String(args[0] ?? args))
    for (const part of ['Control', 'Strokes', 'Guide', 'Clear', 'Undo', 'Redo']) {
      expect(messages.filter((message) => message.includes(`<SignaturePad.${part}>`))).toHaveLength(
        1,
      )
    }
  })
})

describe('SignaturePad: development warnings', () => {
  it('warns when the Control has no accessible name', async () => {
    await render({ named: false })
    const messages = errors.splice(0).map((args) => String(args[0] ?? args))
    expect(messages.filter((message) => message.includes('no accessible name'))).toHaveLength(1)
  })

  it('warns when the Control holds no Strokes', async () => {
    await render({ withStrokes: false })
    const messages = errors.splice(0).map((args) => String(args[0] ?? args))
    expect(messages.filter((message) => message.includes('<SignaturePad.Strokes>'))).toHaveLength(1)
  })
})

describe('SignaturePad: in a Field and a Form', () => {
  it('is named by the Field label, described by its state and the description, and takes the Field name', async () => {
    const view = await render({ variant: 'field' })
    const control = view.get('control')
    expect(control.getAttribute('aria-labelledby')).toBe(view.get('label').id)
    const described = control.getAttribute('aria-describedby')!.split(' ')
    expect(described[0]).toBe(control.lastElementChild!.id)
    expect(described).toContain(view.get('description').id)
    expect(view.hidden().name).toBe('sig')
    expect(view.get('clear').getAttribute('aria-labelledby')).toBe(
      `${view.get('clear').id} ${view.get('label').id}`,
    )
  })

  it('takes the Field disabled state and focuses the Control from the label', async () => {
    const disabled = await render({ variant: 'field', field: { disabled: true } })
    expect(disabled.get('control').hasAttribute('data-disabled')).toBe(true)
    expect(disabled.hidden().disabled).toBe(true)
    const view = await render({ variant: 'field' })
    view.get('label').click()
    await settle()
    expect(document.activeElement).toBe(view.get('control'))
  })

  it('touches the Field when focus leaves the pad, and validates on blur', async () => {
    const view = await render({
      variant: 'field',
      field: {
        validationMode: 'onBlur',
        validate: (value: unknown) => ((value as unknown[]).length ? null : 'Sign it'),
      },
    })
    view.get('control').focus()
    await settle()
    expect(view.get('root').hasAttribute('data-touched')).toBe(false)
    expect(view.get('root').hasAttribute('data-focused')).toBe(true)
    view.get('clear').focus()
    await settle()
    expect(view.get('root').hasAttribute('data-touched')).toBe(false)
    view.get('outside').focus()
    await settle()
    expect(view.get('root').hasAttribute('data-touched')).toBe(true)
    expect(view.get('root').hasAttribute('data-focused')).toBe(false)
    expect(view.get('root').hasAttribute('data-invalid')).toBe(true)
  })

  it('sets filled and dirty on the Field', async () => {
    const view = await render({ variant: 'field' })
    expect(view.get('root').hasAttribute('data-filled')).toBe(false)
    await view.draw()
    expect(view.get('root').hasAttribute('data-filled')).toBe(true)
    expect(view.get('root').hasAttribute('data-dirty')).toBe(true)
  })

  it('submits the strokes under the Field name, and resets them with the form', async () => {
    const onFormSubmit = vi.fn()
    const view = await render({
      variant: 'form',
      root: { format: 'json' },
      onFormSubmit,
    })
    await view.draw()
    view.get('submit').click()
    await settle()
    expect(onFormSubmit.mock.calls[0][0].sig).toHaveLength(1)
    view.get('reset').click()
    await settle()
    expect(view.paths()).toBe(0)
    expect(view.get('root').hasAttribute('data-empty')).toBe(true)
  })

  it('reports a required empty pad on submit and focuses the Control', async () => {
    const onFormSubmit = vi.fn()
    const view = await render({ variant: 'form', root: { required: true }, onFormSubmit })
    view.get('submit').click()
    await settle()
    expect(onFormSubmit).not.toHaveBeenCalled()
    expect(document.activeElement).toBe(view.get('control'))
  })
})
