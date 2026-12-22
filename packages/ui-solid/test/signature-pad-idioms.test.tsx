import { createSignal, flush } from 'solid-js'
import { render } from '@solidjs/testing-library'
import { Field } from '../src/field'
import { Form } from '../src/form'
import { SignaturePad } from '../src/signature-pad'
import type { SignaturePadRootActions } from '../src/signature-pad'

beforeEach(() => {
  ;(globalThis as { BASE_UI_ANIMATIONS_DISABLED?: boolean }).BASE_UI_ANIMATIONS_DISABLED = true
})

const settle = async () => {
  flush()
  await Promise.resolve()
  await Promise.resolve()
  flush()
}
const q = (container: Element, id: string) =>
  container.querySelector<HTMLElement>(`[data-testid="${id}"]`)!
const hidden = (container: Element) =>
  container.querySelector<HTMLInputElement>('input[type="hidden"], input[aria-hidden="true"]')!
const SIZE = { left: 0, top: 0, width: 300, height: 150, right: 300, bottom: 150, x: 0, y: 0 }
const pointer = (type: string, x: number, y: number, init: PointerEventInit = {}) =>
  new PointerEvent(type, {
    bubbles: true,
    cancelable: true,
    button: 0,
    buttons: type === 'pointerup' ? 0 : 1,
    pointerId: 1,
    pointerType: 'mouse',
    clientX: x,
    clientY: y,
    pressure: 0.5,
    ...init,
  })
const draw = async (control: HTMLElement, from = 10, to = 60) => {
  control.getBoundingClientRect = () => ({ ...SIZE, toJSON() {} }) as DOMRect
  control.dispatchEvent(pointer('pointerdown', from, from))
  await settle()
  for (let x = from + 10; x <= to; x += 10) {
    document.dispatchEvent(pointer('pointermove', x, from + (x - from) / 2))
  }
  await settle()
  document.dispatchEvent(pointer('pointerup', to, to))
  await settle()
}
const press = async (element: HTMLElement) => {
  element.click()
  await settle()
}
const key = async (element: HTMLElement, name: string, init: KeyboardEventInit = {}) => {
  element.dispatchEvent(
    new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...init }),
  )
  await settle()
}

type Props = Record<string, unknown> | (() => Record<string, unknown>)
const resolve = (props: Props) =>
  typeof props === 'function' ? (props as () => Record<string, unknown>)() : props
function pad(rootProps: Props = {}, controlProps: Props = {}) {
  return (
    <SignaturePad.Root data-testid="root" {...resolve(rootProps)}>
      <SignaturePad.Control data-testid="control" aria-label="Signature" {...resolve(controlProps)}>
        <SignaturePad.Guide data-testid="guide" />
        <SignaturePad.Strokes data-testid="strokes" />
      </SignaturePad.Control>
      <SignaturePad.Clear data-testid="clear" />
      <SignaturePad.Undo data-testid="undo" />
      <SignaturePad.Redo data-testid="redo" />
    </SignaturePad.Root>
  )
}
const STROKE = {
  pointerType: 'mouse' as const,
  points: [
    { x: 1, y: 1, pressure: 0.5 },
    { x: 20, y: 20, pressure: 0.5 },
  ],
}

describe('SignaturePad idioms', () => {
  it('renders the root, the control with its state text, the strokes, the guide and the buttons', async () => {
    const { container } = render(() => pad())
    await settle()
    const root = q(container, 'root')
    expect(root.tagName).toBe('DIV')
    expect(root.hasAttribute('data-empty')).toBe(true)
    const control = q(container, 'control')
    expect(control.tagName).toBe('DIV')
    expect(control.getAttribute('role')).toBe('application')
    expect(control.getAttribute('aria-roledescription')).toBe('signature pad')
    expect(control.getAttribute('aria-label')).toBe('Signature')
    expect(control.tabIndex).toBe(0)
    expect(control.style.touchAction).toBe('none')
    const text = control.lastElementChild as HTMLElement
    expect(text.tagName).toBe('SPAN')
    expect(text.textContent).toBe('Empty')
    expect(control.getAttribute('aria-describedby')).toBe(text.id)
    const strokes = q(container, 'strokes')
    expect(strokes.tagName.toLowerCase()).toBe('svg')
    expect(strokes.getAttribute('aria-hidden')).toBe('true')
    expect(strokes.getAttribute('focusable')).toBe('false')
    expect(strokes.querySelectorAll('path').length).toBe(0)
    expect(q(container, 'guide').getAttribute('aria-hidden')).toBe('true')
    for (const id of ['clear', 'undo', 'redo']) {
      const button = q(container, id)
      expect(button.tagName).toBe('BUTTON')
      expect(button.getAttribute('type')).toBe('button')
      expect(button.getAttribute('aria-disabled')).toBe('true')
      expect(button.hasAttribute('data-disabled')).toBe(true)
    }
    expect(q(container, 'clear').getAttribute('aria-label')).toBe('Clear')
    expect(q(container, 'undo').getAttribute('aria-label')).toBe('Undo')
    expect(q(container, 'redo').getAttribute('aria-label')).toBe('Redo')
    const input = hidden(container)
    expect(root.lastElementChild).toBe(input)
    const status = container.querySelector<HTMLElement>('[aria-live]')!
    expect(status.getAttribute('aria-atomic')).toBe('true')
    expect(status.previousElementSibling).toBe(root)
  })

  it('draws a stroke with the pointer and reports it with the reason draw', async () => {
    const onValueChange = vi.fn()
    const { container } = render(() => pad({ onValueChange }))
    await settle()
    const control = q(container, 'control')
    await draw(control)
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.lastCall![0]).toHaveLength(1)
    expect(onValueChange.mock.lastCall![1].reason).toBe('draw')
    expect(onValueChange.mock.lastCall![1].event).toBeInstanceOf(Event)
    expect(q(container, 'root').hasAttribute('data-empty')).toBe(false)
    expect(q(container, 'root').hasAttribute('data-filled')).toBe(true)
    expect(q(container, 'strokes').querySelectorAll('path').length).toBe(1)
    expect(q(container, 'strokes').querySelector('path')!.getAttribute('fill')).toBe('currentColor')
    expect(control.lastElementChild!.textContent).toBe('Signed')
    expect(q(container, 'clear').hasAttribute('data-disabled')).toBe(false)
    expect(q(container, 'undo').hasAttribute('data-disabled')).toBe(false)
    expect(q(container, 'redo').hasAttribute('data-disabled')).toBe(true)
  })

  it('marks the root while a stroke is in progress and renders it last with data-drawing', async () => {
    const { container } = render(() => pad())
    await settle()
    const control = q(container, 'control')
    control.getBoundingClientRect = () => ({ ...SIZE, toJSON() {} }) as DOMRect
    control.dispatchEvent(pointer('pointerdown', 10, 10))
    await settle()
    document.dispatchEvent(pointer('pointermove', 40, 30))
    document.dispatchEvent(pointer('pointermove', 70, 40))
    await settle()
    expect(q(container, 'root').hasAttribute('data-drawing')).toBe(true)
    expect(control.hasAttribute('data-drawing')).toBe(true)
    const paths = q(container, 'strokes').querySelectorAll('path')
    expect(paths.length).toBe(1)
    expect(paths[0].hasAttribute('data-drawing')).toBe(true)
    document.dispatchEvent(pointer('pointerup', 70, 40))
    await settle()
    expect(q(container, 'root').hasAttribute('data-drawing')).toBe(false)
    expect(q(container, 'strokes').querySelector('path')!.hasAttribute('data-drawing')).toBe(false)
  })

  it('undoes, redoes and clears with the buttons and the keys, with their reasons', async () => {
    const onValueChange = vi.fn()
    const { container } = render(() => pad({ onValueChange }))
    await settle()
    await draw(q(container, 'control'))
    await press(q(container, 'undo'))
    expect(onValueChange.mock.lastCall![0]).toHaveLength(0)
    expect(onValueChange.mock.lastCall![1].reason).toBe('undo-press')
    expect(q(container, 'root').hasAttribute('data-empty')).toBe(true)
    expect(q(container, 'redo').hasAttribute('data-disabled')).toBe(false)
    await press(q(container, 'redo'))
    expect(onValueChange.mock.lastCall![0]).toHaveLength(1)
    expect(onValueChange.mock.lastCall![1].reason).toBe('redo-press')
    await press(q(container, 'clear'))
    expect(onValueChange.mock.lastCall![0]).toHaveLength(0)
    expect(onValueChange.mock.lastCall![1].reason).toBe('clear-press')
    const status = container.querySelector<HTMLElement>('[aria-live]')!
    await settle()
    expect(status.textContent).toBe('Signature cleared')
    await key(q(container, 'control'), 'z', { ctrlKey: true })
    expect(onValueChange.mock.lastCall![0]).toHaveLength(1)
    expect(onValueChange.mock.lastCall![1].reason).toBe('keyboard')
  })

  it('keeps the strokes when the change is canceled, and follows a controlled signal', async () => {
    const [value, setValue] = createSignal<unknown[]>([])
    const { container } = render(() =>
      pad(() => ({
        value: value(),
        onValueChange: (next: unknown[], details: { cancel(): void }) => {
          if (next.length > 1) details.cancel()
          else setValue(next)
        },
      })),
    )
    await settle()
    const control = q(container, 'control')
    await draw(control)
    expect(q(container, 'strokes').querySelectorAll('path').length).toBe(1)
    await draw(control)
    expect(q(container, 'strokes').querySelectorAll('path').length).toBe(1)
    setValue([])
    await settle()
    expect(q(container, 'strokes').querySelectorAll('path').length).toBe(0)
    expect(q(container, 'root').hasAttribute('data-empty')).toBe(true)
    setValue([STROKE])
    await settle()
    expect(q(container, 'strokes').querySelectorAll('path').length).toBe(1)
    expect(control.lastElementChild!.textContent).toBe('Signed')
  })

  it('starts from defaultValue and ignores a later one', async () => {
    const [initial, setInitial] = createSignal<unknown[]>([STROKE])
    const { container } = render(() => pad(() => ({ defaultValue: initial() })))
    await settle()
    expect(q(container, 'strokes').querySelectorAll('path').length).toBe(1)
    setInitial([])
    await settle()
    expect(q(container, 'strokes').querySelectorAll('path').length).toBe(1)
  })

  it('gives actionsRef the actions, and the exports read the strokes', async () => {
    const actionsRef: { current: SignaturePadRootActions | null } = { current: null }
    const onValueChange = vi.fn()
    const { container } = render(() => pad({ actionsRef, defaultValue: [STROKE], onValueChange }))
    await settle()
    const actions = actionsRef.current!
    expect(Object.keys(actions)).toHaveLength(6)
    expect(Object.keys(actions)).toEqual(
      expect.arrayContaining(['clear', 'redo', 'toBlob', 'toDataURL', 'toSVG', 'undo']),
    )
    expect(actions.toSVG()).toContain('<svg')
    expect(actions.clear()).toBe(true)
    await settle()
    expect(onValueChange.mock.lastCall![1].reason).toBe('imperative-action')
    expect(q(container, 'root').hasAttribute('data-empty')).toBe(true)
    expect(actions.undo()).toBe(true)
    await settle()
    expect(q(container, 'strokes').querySelectorAll('path').length).toBe(1)
  })

  it('disables the pad: no stroke, no buttons, and the state on every part', async () => {
    const [disabled, setDisabled] = createSignal(true)
    const onValueChange = vi.fn()
    const { container } = render(() => pad(() => ({ disabled: disabled(), onValueChange })))
    await settle()
    await draw(q(container, 'control'))
    expect(onValueChange).not.toHaveBeenCalled()
    for (const id of ['root', 'control', 'strokes', 'guide']) {
      expect(q(container, id).hasAttribute('data-disabled')).toBe(true)
    }
    expect(q(container, 'control').hasAttribute('tabindex')).toBe(false)
    expect(hidden(container).disabled).toBe(true)
    setDisabled(false)
    await settle()
    expect(q(container, 'control').tabIndex).toBe(0)
    await draw(q(container, 'control'))
    expect(onValueChange).toHaveBeenCalledTimes(1)
  })

  it('does not draw while readOnly, keeps the control focusable and submits the value', async () => {
    const onValueChange = vi.fn()
    const { container } = render(() =>
      pad({ readOnly: true, onValueChange, format: 'json', defaultValue: [STROKE], name: 'sig' }),
    )
    await settle()
    await draw(q(container, 'control'))
    expect(onValueChange).not.toHaveBeenCalled()
    expect(q(container, 'root').hasAttribute('data-readonly')).toBe(true)
    expect(q(container, 'control').tabIndex).toBe(0)
    expect(q(container, 'clear').hasAttribute('data-disabled')).toBe(true)
    const input = hidden(container)
    expect(input.name).toBe('sig')
    expect(JSON.parse(input.value)).toHaveLength(1)
  })

  it('writes the hidden input in the format, with name, form and required', async () => {
    const [format, setFormat] = createSignal<'svg' | 'json'>('json')
    const { container } = render(() =>
      pad(() => ({
        format: format(),
        defaultValue: [STROKE],
        name: 'sig',
        form: 'other',
        required: true,
      })),
    )
    await settle()
    const input = hidden(container)
    expect(input.name).toBe('sig')
    expect(input.getAttribute('form')).toBe('other')
    expect(input.required).toBe(true)
    expect(q(container, 'root').hasAttribute('data-required')).toBe(true)
    expect(q(container, 'control').lastElementChild!.textContent).toBe('Signed, Required')
    expect(JSON.parse(input.value)).toHaveLength(1)
    setFormat('svg')
    await settle()
    expect(input.value).toContain('data:image/svg+xml')
  })

  it('restores defaultValue on the form reset', async () => {
    const onValueChange = vi.fn()
    const { container } = render(() => (
      <Form>
        <SignaturePad.Root data-testid="root" name="sig" onValueChange={onValueChange}>
          <SignaturePad.Control data-testid="control" aria-label="Signature">
            <SignaturePad.Strokes data-testid="strokes" />
          </SignaturePad.Control>
        </SignaturePad.Root>
      </Form>
    ))
    await settle()
    await draw(q(container, 'control'))
    expect(q(container, 'strokes').querySelectorAll('path').length).toBe(1)
    container.querySelector('form')!.reset()
    await new Promise((resolve) => setTimeout(resolve, 0))
    await settle()
    expect(q(container, 'strokes').querySelectorAll('path').length).toBe(0)
    expect(onValueChange.mock.lastCall![1].reason).toBe('form-reset')
  })

  it('takes labels for the texts', async () => {
    const { container } = render(() =>
      pad({ labels: { empty: 'Vide', clear: 'Effacer', roleDescription: 'zone' } }),
    )
    await settle()
    expect(q(container, 'control').getAttribute('aria-roledescription')).toBe('zone')
    expect(q(container, 'control').lastElementChild!.textContent).toBe('Vide')
    expect(q(container, 'clear').getAttribute('aria-label')).toBe('Effacer')
  })

  it('takes the state in class, style and render, and a function child of the Control', async () => {
    const { container } = render(() => (
      <SignaturePad.Root defaultValue={[STROKE]} data-testid="root">
        <SignaturePad.Control
          data-testid="control"
          aria-label="Signature"
          className={(state) => (state.empty ? 'empty' : 'signed')}
          style={(state) => ({ 'z-index': state.empty ? '1' : '2' })}
        >
          {(state: { empty: boolean }) => <i data-testid="child">{String(state.empty)}</i>}
        </SignaturePad.Control>
        <SignaturePad.Clear
          data-testid="clear"
          render={(props, state) => <a {...props} data-disabled-state={String(state.disabled)} />}
        />
      </SignaturePad.Root>
    ))
    await settle()
    expect(q(container, 'control').className).toBe('signed')
    expect(q(container, 'control').style.zIndex).toBe('2')
    expect(q(container, 'child').textContent).toBe('false')
    expect(q(container, 'clear').tagName).toBe('A')
    expect(q(container, 'clear').getAttribute('data-disabled-state')).toBe('false')
  })

  it('names the buttons with the Field label and takes the Field description and state', async () => {
    const { container } = render(() => (
      <Field.Root name="signature">
        <Field.Label data-testid="fieldLabel">Signature</Field.Label>
        <SignaturePad.Root data-testid="root">
          <SignaturePad.Control data-testid="control">
            <SignaturePad.Strokes />
          </SignaturePad.Control>
          <SignaturePad.Clear data-testid="clear" />
        </SignaturePad.Root>
        <Field.Description data-testid="description">Sign here</Field.Description>
      </Field.Root>
    ))
    await settle()
    const label = q(container, 'fieldLabel')
    const control = q(container, 'control')
    expect(control.getAttribute('aria-labelledby')).toContain(label.id)
    expect(control.getAttribute('aria-describedby')).toContain(q(container, 'description').id)
    expect(q(container, 'clear').getAttribute('aria-labelledby')).toContain(label.id)
    expect(hidden(container).name).toBe('signature')
    expect(q(container, 'root').hasAttribute('data-dirty')).toBe(false)
    control.focus()
    await settle()
    expect(q(container, 'root').hasAttribute('data-focused')).toBe(true)
    await draw(control)
    expect(q(container, 'root').hasAttribute('data-dirty')).toBe(true)
    expect(q(container, 'root').hasAttribute('data-filled')).toBe(true)
    control.blur()
    await settle()
    expect(q(container, 'root').hasAttribute('data-touched')).toBe(true)
  })

  it('focuses the Control when the Field label is pressed', async () => {
    const { container } = render(() => (
      <Field.Root>
        <Field.Label data-testid="fieldLabel">Signature</Field.Label>
        <SignaturePad.Root>
          <SignaturePad.Control data-testid="control">
            <SignaturePad.Strokes />
          </SignaturePad.Control>
        </SignaturePad.Root>
      </Field.Root>
    ))
    await settle()
    q(container, 'fieldLabel').click()
    await settle()
    expect(document.activeElement).toBe(q(container, 'control'))
  })

  it('gives refs, attributes and handlers through on the parts', async () => {
    const onClick = vi.fn()
    const onPointerDown = vi.fn()
    let root: HTMLElement | undefined
    let control: HTMLElement | undefined
    const { container } = render(() =>
      pad(
        { ref: (el: HTMLElement) => (root = el), title: 'pad', onClick },
        { ref: (el: HTMLElement) => (control = el), onPointerDown },
      ),
    )
    await settle()
    expect(root).toBe(q(container, 'root'))
    expect(control).toBe(q(container, 'control'))
    expect(root!.getAttribute('title')).toBe('pad')
    root!.click()
    expect(onClick).toHaveBeenCalledTimes(1)
    await draw(control!)
    expect(onPointerDown).toHaveBeenCalledTimes(1)
  })

  it('renders a part outside a Root inert and warns once', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { container } = render(() => (
      <>
        <SignaturePad.Control data-testid="control" aria-label="x" />
        <SignaturePad.Clear data-testid="clear" />
      </>
    ))
    await settle()
    await draw(q(container, 'control'))
    expect(q(container, 'clear').hasAttribute('data-disabled')).toBe(true)
    expect(warn.mock.calls.length).toBeGreaterThan(0)
    warn.mockRestore()
  })
})
