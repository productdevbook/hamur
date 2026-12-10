import { Component, signal } from '@angular/core'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Field } from '../src/field'
import { SignaturePad } from '../src/signature-pad'
import type { SignaturePadRootActions, SignaturePadValue } from '../src/signature-pad'
import { flush, isJSDOM, render, screen } from './helpers'

const STROKE = {
  points: [
    { x: 10, y: 20, pressure: 0.5 },
    { x: 40, y: 25, pressure: 0.6 },
    { x: 80, y: 15, pressure: 0.4 },
  ],
  pointerType: 'mouse',
} as const

const DOT = { points: [{ x: 50, y: 50, pressure: 1 }], pointerType: 'pen' } as const

const PARTS = `
  <div hamurSignaturePadControl data-testid="control" style="width: 300px; height: 150px">
    <div hamurSignaturePadGuide data-testid="guide">Sign above</div>
    <svg hamurSignaturePadStrokes data-testid="strokes"></svg>
  </div>
  <button hamurSignaturePadClear data-testid="clear">Clear</button>
  <button hamurSignaturePadUndo data-testid="undo">Undo</button>
  <button hamurSignaturePadRedo data-testid="redo">Redo</button>`

const control = () => screen.getByTestId('control')
const paths = () => Array.from(screen.getByTestId('strokes').querySelectorAll('path'))

function layout() {
  if (!isJSDOM) return
  const element = control()
  element.getBoundingClientRect = () => DOMRect.fromRect({ x: 0, y: 0, width: 300, height: 150 })
  Object.defineProperty(element, 'offsetWidth', { configurable: true, value: 300 })
  Object.defineProperty(element, 'offsetHeight', { configurable: true, value: 150 })
}

async function pointer(type: string, x: number, y: number, buttons: number) {
  const rect = control().getBoundingClientRect()
  control().dispatchEvent(
    new PointerEvent(type, {
      bubbles: true,
      cancelable: true,
      pointerId: 1,
      pointerType: 'mouse',
      isPrimary: true,
      button: type === 'pointermove' ? -1 : 0,
      buttons,
      pressure: buttons ? 0.5 : 0,
      clientX: rect.left + x,
      clientY: rect.top + y,
    }),
  )
  await flush()
}

async function draw(points: ReadonlyArray<readonly [number, number]>) {
  const [first, ...rest] = points
  await pointer('pointerdown', first![0], first![1], 1)
  for (const [x, y] of rest) await pointer('pointermove', x, y, 1)
  const last = points.at(-1)!
  await pointer('pointerup', last[0], last[1], 0)
}

describe('SignaturePad idioms', () => {
  const CAPTURE = ['setPointerCapture', 'releasePointerCapture', 'hasPointerCapture'] as const
  const saved = CAPTURE.map((method) => Object.getOwnPropertyDescriptor(Element.prototype, method))

  beforeEach(() => {
    for (const method of CAPTURE) {
      Object.defineProperty(Element.prototype, method, {
        configurable: true,
        writable: true,
        value: () => false,
      })
    }
  })

  afterEach(() => {
    CAPTURE.forEach((method, index) => {
      const descriptor = saved[index]
      if (descriptor) Object.defineProperty(Element.prototype, method, descriptor)
      else delete (Element.prototype as unknown as Record<string, unknown>)[method]
    })
  })

  it('exposes the parts through exportAs with their state', async () => {
    @Component({
      imports: [SignaturePad],
      template: `<div
        hamurSignaturePadRoot
        #r="hamurSignaturePadRoot"
        [defaultValue]="strokes"
        readOnly
        required
      >
        <div hamurSignaturePadControl #c="hamurSignaturePadControl">
          <div hamurSignaturePadGuide #g="hamurSignaturePadGuide"></div>
          <svg hamurSignaturePadStrokes #s="hamurSignaturePadStrokes"></svg>
        </div>
        <button hamurSignaturePadClear #cl="hamurSignaturePadClear"></button>
        <button hamurSignaturePadUndo #u="hamurSignaturePadUndo"></button>
        <button hamurSignaturePadRedo #re="hamurSignaturePadRedo"></button>
        <output data-testid="out"
          >{{ r.state().empty }}|{{ r.state().drawing }}|{{ r.state().readOnly }}|{{
            r.state().required
          }}|{{ c.state().empty }}|{{ g.state().filled }}|{{ s.state().readOnly }}|{{
            cl.state().disabled
          }}|{{ u.state().disabled }}|{{ re.state().disabled }}</output
        >
      </div>`,
    })
    class Host {
      strokes = [STROKE]
    }
    await render(Host)
    expect(screen.getByTestId('out').textContent).toBe(
      'false|false|true|true|false|true|true|true|true|true',
    )
  })

  it('keeps what the template wrote: static attributes, bindings, classes and styles', async () => {
    const color = signal('red')
    @Component({
      imports: [SignaturePad],
      template: `<div
        hamurSignaturePadRoot
        class="a"
        [class.b]="true"
        [style.color]="color()"
        data-extra="x"
        [attr.data-bound]="color()"
        data-testid="root"
      >
        <div hamurSignaturePadControl class="c" title="control" data-testid="control">
          <div hamurSignaturePadGuide class="g" title="guide" data-testid="guide"></div>
          <svg hamurSignaturePadStrokes class="s" data-testid="strokes"></svg>
        </div>
        <button hamurSignaturePadClear class="x" title="clear" data-testid="clear">Clear</button>
        <button hamurSignaturePadUndo class="x" title="undo" data-testid="undo">Undo</button>
        <button hamurSignaturePadRedo class="x" title="redo" data-testid="redo">Redo</button>
      </div>`,
    })
    class Host {
      color = color
    }
    await render(Host)
    const root = screen.getByTestId('root')
    expect(root).toHaveClass('a', 'b')
    expect(root.style.color).toBe('red')
    expect(root).toHaveAttribute('data-extra', 'x')
    expect(root).toHaveAttribute('data-bound', 'red')
    expect(root).toHaveAttribute('data-empty')
    color.set('blue')
    await flush()
    expect(root.style.color).toBe('blue')
    expect(root).toHaveAttribute('data-bound', 'blue')
    expect(screen.getByTestId('control')).toHaveClass('c')
    expect(screen.getByTestId('control')).toHaveAttribute('title', 'control')
    expect(screen.getByTestId('control').style.touchAction).toBe('none')
    expect(screen.getByTestId('guide')).toHaveClass('g')
    expect(screen.getByTestId('guide')).toHaveAttribute('aria-hidden', 'true')
    expect(screen.getByTestId('strokes')).toHaveClass('s')
    expect(screen.getByTestId('strokes')).toHaveAttribute('aria-hidden', 'true')
    expect(screen.getByTestId('strokes')).toHaveAttribute('focusable', 'false')
    for (const id of ['clear', 'undo', 'redo']) {
      expect(screen.getByTestId(id)).toHaveClass('x')
      expect(screen.getByTestId(id)).toHaveAttribute('title', id)
    }
    expect(root).not.toHaveAttribute('hamurSignaturePadRoot')
  })

  it('takes the function forms of className and styleFn on every part', async () => {
    @Component({
      imports: [SignaturePad],
      template: `<div
        hamurSignaturePadRoot
        [defaultValue]="strokes"
        [className]="cls"
        [styleFn]="sty"
        data-testid="root"
      >
        <div hamurSignaturePadControl [className]="cls" [styleFn]="sty" data-testid="control">
          <div hamurSignaturePadGuide [className]="cls" [styleFn]="sty" data-testid="guide"></div>
          <svg
            hamurSignaturePadStrokes
            [className]="cls"
            [styleFn]="sty"
            data-testid="strokes"
          ></svg>
        </div>
        <button hamurSignaturePadClear [className]="btn" [styleFn]="btnStyle" data-testid="clear">
          Clear
        </button>
        <button hamurSignaturePadUndo [className]="btn" [styleFn]="btnStyle" data-testid="undo">
          Undo
        </button>
        <button hamurSignaturePadRedo [className]="btn" [styleFn]="btnStyle" data-testid="redo">
          Redo
        </button>
      </div>`,
    })
    class Host {
      strokes = [STROKE]
      cls = (state: { empty: boolean; drawing: boolean }) => `e-${state.empty}-${state.drawing}`
      sty = (state: { empty: boolean }) => ({ '--seen': String(state.empty) })
      btn = (state: { disabled: boolean }) => `d-${state.disabled}`
      btnStyle = (state: { disabled: boolean }) => ({ '--btn': String(state.disabled) })
    }
    await render(Host)
    for (const id of ['root', 'control', 'guide', 'strokes']) {
      expect(screen.getByTestId(id)).toHaveClass('e-false-false')
      expect(screen.getByTestId(id).style.getPropertyValue('--seen')).toBe('false')
    }
    expect(screen.getByTestId('clear')).toHaveClass('d-false')
    expect(screen.getByTestId('undo')).toHaveClass('d-true')
    expect(screen.getByTestId('redo')).toHaveClass('d-true')
    expect(screen.getByTestId('undo').style.getPropertyValue('--btn')).toBe('true')
  })

  it('reads the number, boolean and format inputs as attributes', async () => {
    @Component({
      imports: [SignaturePad],
      template: `<div
          hamurSignaturePadRoot
          name="narrow"
          minStrokeWidth="1"
          maxStrokeWidth="2"
          [defaultValue]="dots"
          data-testid="narrow"
        >
          <div hamurSignaturePadControl>
            <svg hamurSignaturePadStrokes data-testid="narrow-strokes"></svg>
          </div>
        </div>
        <div
          hamurSignaturePadRoot
          name="wide"
          minStrokeWidth="8"
          maxStrokeWidth="20"
          format="json"
          disabled
          readOnly
          required
          [defaultValue]="dots"
          data-testid="wide"
        >
          <div hamurSignaturePadControl>
            <svg hamurSignaturePadStrokes data-testid="wide-strokes"></svg>
          </div>
        </div>`,
    })
    class Host {
      dots = [DOT]
    }
    await render(Host)
    const d = (id: string) => screen.getByTestId(id).querySelector('path')!.getAttribute('d')
    expect(d('narrow-strokes')).not.toBe(d('wide-strokes'))
    const wide = screen.getByTestId('wide')
    expect(wide).toHaveAttribute('data-disabled')
    expect(wide).toHaveAttribute('data-readonly')
    expect(wide).toHaveAttribute('data-required')
    expect(screen.getByTestId('narrow')).not.toHaveAttribute('data-disabled')
    const json = document.querySelector('input[name="wide"]') as HTMLInputElement
    expect(JSON.parse(json.value)).toEqual([DOT])
    expect(json).toBeRequired()
    expect(json).toBeDisabled()
    expect(json).toHaveAttribute('readonly')
  })

  it('draws a stroke per drag with its reason and event, and keeps a controlled value', async () => {
    const changes: any[] = []
    const value = signal<SignaturePadValue>([])
    @Component({
      imports: [SignaturePad],
      template: `<div hamurSignaturePadRoot [value]="value()" (valueChange)="changes.push($event)">
        ${PARTS}
      </div>`,
    })
    class Host {
      value = value
      changes = changes
    }
    await render(Host)
    layout()
    await draw([
      [20, 30],
      [60, 60],
      [120, 40],
    ])
    expect(changes).toHaveLength(1)
    expect(changes[0].value).toHaveLength(1)
    expect(changes[0].value[0].points.length).toBeGreaterThan(1)
    expect(changes[0].details.reason).toBeTruthy()
    expect(changes[0].details.event).toBeInstanceOf(Event)
    expect(paths()).toHaveLength(0)
    value.set(changes[0].value)
    await flush()
    expect(paths()).toHaveLength(1)
    expect(screen.getByTestId('clear')).not.toHaveAttribute('aria-disabled')
  })

  it('shows the stroke in progress last with data-drawing', async () => {
    @Component({
      imports: [SignaturePad],
      template: `<div hamurSignaturePadRoot [defaultValue]="strokes" data-testid="root">
        ${PARTS}
      </div>`,
    })
    class Host {
      strokes = [STROKE]
    }
    await render(Host)
    layout()
    expect(paths()).toHaveLength(1)
    await pointer('pointerdown', 20, 30, 1)
    await pointer('pointermove', 60, 60, 1)
    expect(screen.getByTestId('root')).toHaveAttribute('data-drawing')
    expect(paths()).toHaveLength(2)
    expect(paths()[0]).not.toHaveAttribute('data-drawing')
    expect(paths()[1]).toHaveAttribute('data-drawing')
    expect(paths()[1]).toHaveAttribute('fill', 'currentColor')
    await pointer('pointerup', 60, 60, 0)
    expect(screen.getByTestId('root')).not.toHaveAttribute('data-drawing')
    expect(paths()).toHaveLength(2)
    expect(paths()[1]).not.toHaveAttribute('data-drawing')
  })

  it('does not apply a change that is canceled', async () => {
    @Component({
      imports: [SignaturePad],
      template: `<div hamurSignaturePadRoot (valueChange)="$event.details.cancel()">${PARTS}</div>`,
    })
    class Host {}
    await render(Host)
    layout()
    await draw([
      [20, 30],
      [60, 60],
    ])
    expect(paths()).toHaveLength(0)
    expect(screen.getByTestId('undo')).toHaveAttribute('aria-disabled', 'true')
  })

  it('takes defaultValue once and ignores a later one', async () => {
    const strokes = signal<SignaturePadValue>([STROKE])
    @Component({
      imports: [SignaturePad],
      template: `<div hamurSignaturePadRoot [defaultValue]="strokes()">${PARTS}</div>`,
    })
    class Host {
      strokes = strokes
    }
    await render(Host)
    expect(paths()).toHaveLength(1)
    strokes.set([STROKE, DOT])
    await flush()
    expect(paths()).toHaveLength(1)
  })

  it('clears, undoes and redoes with the buttons and the shortcuts', async () => {
    const changes: any[] = []
    @Component({
      imports: [SignaturePad],
      template: `<div hamurSignaturePadRoot (valueChange)="changes.push($event)">${PARTS}</div>`,
    })
    class Host {
      changes = changes
    }
    const { user } = await render(Host)
    layout()
    await draw([
      [20, 30],
      [60, 60],
    ])
    await draw([
      [20, 90],
      [90, 100],
    ])
    expect(paths()).toHaveLength(2)
    await user.click(screen.getByTestId('undo'))
    expect(paths()).toHaveLength(1)
    await user.click(screen.getByTestId('redo'))
    expect(paths()).toHaveLength(2)
    await user.click(screen.getByTestId('clear'))
    expect(paths()).toHaveLength(0)
    expect(screen.getByTestId('clear')).toHaveAttribute('aria-disabled', 'true')
    await user.click(screen.getByTestId('undo'))
    expect(paths()).toHaveLength(2)
    control().focus()
    await user.keyboard('{Control>}z{/Control}')
    expect(paths()).toHaveLength(1)
    await user.keyboard('{Control>}{Shift>}z{/Shift}{/Control}')
    expect(paths()).toHaveLength(2)
    expect(changes.length).toBeGreaterThanOrEqual(7)
  })

  it('exports and edits through actionsRef', async () => {
    const actionsRef: { current: SignaturePadRootActions | null } = { current: null }
    const changes: any[] = []
    @Component({
      imports: [SignaturePad],
      template: `<div
        hamurSignaturePadRoot
        [defaultValue]="strokes"
        [actionsRef]="actionsRef"
        (valueChange)="changes.push($event)"
      >
        ${PARTS}
      </div>`,
    })
    class Host {
      strokes = [STROKE]
      actionsRef = actionsRef
      changes = changes
    }
    await render(Host)
    expect(Object.keys(actionsRef.current!).sort()).toEqual([
      'clear',
      'redo',
      'toBlob',
      'toDataURL',
      'toSVG',
      'undo',
    ])
    expect(actionsRef.current!.toSVG()).toContain('<svg')
    expect(actionsRef.current!.toSVG()).toContain('<path')
    expect(actionsRef.current!.clear()).toBe(true)
    await flush()
    expect(paths()).toHaveLength(0)
    expect(changes.at(-1).details.reason).toBe('imperative-action')
    expect(actionsRef.current!.undo()).toBe(true)
    await flush()
    expect(paths()).toHaveLength(1)
    expect(actionsRef.current!.redo()).toBe(true)
    await flush()
    expect(paths()).toHaveLength(0)
    expect(actionsRef.current!.redo()).toBe(false)
  })

  it('names the Control by its label and describes it with its state text', async () => {
    @Component({
      imports: [SignaturePad],
      template: `<div hamurSignaturePadRoot required [labels]="labels">
          <div hamurSignaturePadControl id="mine" aria-label="Sign here" data-testid="named">
            <svg hamurSignaturePadStrokes></svg>
          </div>
        </div>
        <div hamurSignaturePadRoot [defaultValue]="strokes">
          <div hamurSignaturePadControl aria-label="Other" data-testid="signed">
            <svg hamurSignaturePadStrokes></svg>
          </div>
        </div>`,
    })
    class Host {
      strokes = [STROKE]
      labels = { roleDescription: 'unterschrift', empty: 'Leer' }
    }
    await render(Host)
    const named = screen.getByTestId('named')
    expect(named).toHaveAttribute('role', 'application')
    expect(named).toHaveAttribute('aria-roledescription', 'unterschrift')
    expect(named).toHaveAttribute('id', 'mine')
    expect(named).toHaveAttribute('tabindex', '0')
    const text = document.getElementById(named.getAttribute('aria-describedby')!)!
    expect(text.textContent).toBe('Leer, Required')
    expect(named.lastElementChild).toBe(text)
    const signed = screen.getByTestId('signed')
    expect(signed).toHaveAttribute('aria-roledescription', 'signature pad')
    expect(document.getElementById(signed.getAttribute('aria-describedby')!)!.textContent).toBe(
      'Signed',
    )
  })

  it('names the buttons from labels and the Field label, and keeps them focusable while unavailable', async () => {
    @Component({
      imports: [Field, SignaturePad],
      template: `<div hamurFieldRoot>
        <label hamurFieldLabel>Signature</label>
        <div hamurSignaturePadRoot [labels]="labels">
          <div hamurSignaturePadControl><svg hamurSignaturePadStrokes></svg></div>
          <button hamurSignaturePadClear data-testid="clear">Clear</button>
          <button hamurSignaturePadUndo data-testid="undo">Undo</button>
          <button hamurSignaturePadRedo [focusableWhenDisabled]="false" data-testid="redo">
            Redo
          </button>
          <span hamurSignaturePadClear [nativeButton]="false" data-testid="span">x</span>
        </div>
      </div>`,
    })
    class Host {
      labels = { undo: 'Zurück' }
    }
    const { user } = await render(Host)
    expect(screen.getByTestId('clear')).toHaveAccessibleName('Clear Signature')
    expect(screen.getByTestId('undo')).toHaveAccessibleName('Zurück Signature')
    expect(screen.getByRole('application')).toHaveAccessibleName('Signature')
    expect(screen.getByTestId('undo')).toHaveAttribute('aria-disabled', 'true')
    expect(screen.getByTestId('undo')).not.toHaveAttribute('disabled')
    expect(screen.getByTestId('redo')).toBeDisabled()
    expect(screen.getByTestId('span')).toHaveAttribute('role', 'button')
    screen.getByTestId('undo').focus()
    expect(document.activeElement).toBe(screen.getByTestId('undo'))
    await user.click(screen.getByTestId('undo'))
    expect(screen.getByTestId('undo')).toHaveAttribute('aria-disabled', 'true')
  })

  it('ignores a pointer and the shortcuts while disabled or read only', async () => {
    const changes: any[] = []
    @Component({
      imports: [SignaturePad],
      template: `<div
          hamurSignaturePadRoot
          disabled
          [defaultValue]="strokes"
          (valueChange)="changes.push($event)"
          data-testid="disabled"
        >
          <div hamurSignaturePadControl data-testid="control" aria-label="One">
            <svg hamurSignaturePadStrokes></svg>
          </div>
          <button hamurSignaturePadClear data-testid="clear">Clear</button>
        </div>
        <div hamurSignaturePadRoot readOnly [defaultValue]="strokes" data-testid="readonly">
          <div hamurSignaturePadControl data-testid="ro-control" aria-label="Two">
            <svg hamurSignaturePadStrokes></svg>
          </div>
          <button hamurSignaturePadClear data-testid="ro-clear">Clear</button>
        </div>`,
    })
    class Host {
      strokes = [STROKE]
      changes = changes
    }
    const { user } = await render(Host)
    layout()
    const control_ = screen.getByTestId('control')
    expect(control_).toHaveAttribute('aria-disabled', 'true')
    expect(control_).not.toHaveAttribute('tabindex')
    await draw([
      [20, 30],
      [60, 60],
    ])
    await user.click(screen.getByTestId('clear'))
    expect(changes).toHaveLength(0)
    expect(screen.getByTestId('clear')).toHaveAttribute('aria-disabled', 'true')
    const ro = screen.getByTestId('ro-control')
    expect(ro).toHaveAttribute('aria-disabled', 'true')
    expect(ro).toHaveAttribute('tabindex', '0')
    expect(screen.getByTestId('ro-clear')).toHaveAttribute('aria-disabled', 'true')
  })

  it('submits the strokes in a hidden input after its content, and resets with the form', async () => {
    @Component({
      imports: [SignaturePad],
      template: `<form id="f" data-testid="form"></form>
        <div
          hamurSignaturePadRoot
          name="signature"
          form="f"
          format="json"
          required
          [defaultValue]="strokes"
          data-testid="root"
        >
          ${PARTS}
        </div>`,
    })
    class Host {
      strokes = [STROKE]
    }
    const { user } = await render(Host)
    layout()
    const hidden = document.querySelector('input[name="signature"]') as HTMLInputElement
    expect(hidden).not.toBeNull()
    expect(hidden.parentElement).toBe(screen.getByTestId('root'))
    expect(hidden).toBe(screen.getByTestId('root').lastElementChild)
    expect(hidden).toHaveAttribute('aria-hidden', 'true')
    expect(hidden).toHaveAttribute('tabindex', '-1')
    expect(hidden).toHaveAttribute('form', 'f')
    expect(hidden).toBeRequired()
    expect(JSON.parse(hidden.value)).toEqual([STROKE])
    await user.click(screen.getByTestId('clear'))
    expect(hidden.value).toBe('')
  })

  it('writes a data URL for the raster formats once mounted', async () => {
    @Component({
      imports: [SignaturePad],
      template: `<div hamurSignaturePadRoot name="image" [defaultValue]="strokes">${PARTS}</div>`,
    })
    class Host {
      strokes = [STROKE]
    }
    await render(Host)
    layout()
    const hidden = document.querySelector('input[name="image"]') as HTMLInputElement
    await flush()
    expect(hidden).not.toBeNull()
    if (!isJSDOM) expect(hidden.value).toMatch(/^data:image\/png/)
  })

  it('announces in a live region that follows the Root', async () => {
    @Component({
      imports: [SignaturePad],
      template: `<div hamurSignaturePadRoot [defaultValue]="strokes" data-testid="root">
        ${PARTS}
      </div>`,
    })
    class Host {
      strokes = [STROKE]
    }
    const { user } = await render(Host)
    const status = screen.getByTestId('root').nextElementSibling as HTMLElement
    expect(status).toHaveAttribute('aria-live', 'polite')
    expect(status).toHaveAttribute('aria-atomic', 'true')
    await user.click(screen.getByTestId('clear'))
    expect(status.textContent).not.toBe('')
  })

  it('shows the state of a Field, names the Control with its label and validates on blur', async () => {
    const validate = vi.fn((value: unknown) =>
      Array.isArray(value) && value.length === 0 ? 'Sign please' : null,
    )
    @Component({
      imports: [Field, SignaturePad],
      template: `<div
        hamurFieldRoot
        name="signature"
        validationMode="onBlur"
        [validate]="validate"
        data-testid="field"
      >
        <label hamurFieldLabel data-testid="label">Signature</label>
        <div hamurSignaturePadRoot data-testid="root">${PARTS}</div>
        <p hamurFieldDescription data-testid="description">Sign</p>
        <button data-testid="after">after</button>
      </div>`,
    })
    class Host {
      validate = validate
    }
    const { user } = await render(Host)
    layout()
    const root = screen.getByTestId('root')
    expect(control()).toHaveAttribute('aria-labelledby', screen.getByTestId('label').id)
    expect(control().getAttribute('aria-describedby')).toContain(
      screen.getByTestId('description').id,
    )
    expect(root).not.toHaveAttribute('data-touched')
    control().focus()
    await flush()
    expect(root).toHaveAttribute('data-focused')
    await user.click(screen.getByTestId('after'))
    expect(root).toHaveAttribute('data-touched')
    expect(validate).toHaveBeenCalled()
    expect(root).toHaveAttribute('data-invalid')
    expect(control()).toHaveAttribute('aria-invalid', 'true')
    await draw([
      [20, 30],
      [60, 60],
    ])
    expect(root).toHaveAttribute('data-dirty')
    expect(root).toHaveAttribute('data-filled')
  })

  it('is disabled by its Field', async () => {
    @Component({
      imports: [Field, SignaturePad],
      template: `<div hamurFieldRoot disabled>
        <div hamurSignaturePadRoot data-testid="root">${PARTS}</div>
      </div>`,
    })
    class Host {}
    await render(Host)
    expect(screen.getByTestId('root')).toHaveAttribute('data-disabled')
    expect(control()).toHaveAttribute('aria-disabled', 'true')
    expect(screen.getByTestId('clear')).toHaveAttribute('aria-disabled', 'true')
  })

  it('warns once for a part outside a Root and does not throw', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    @Component({
      imports: [SignaturePad],
      template: `<div hamurSignaturePadControl data-testid="control" aria-label="Lonely">
          <svg hamurSignaturePadStrokes></svg>
          <div hamurSignaturePadGuide></div>
        </div>
        <button hamurSignaturePadClear data-testid="clear">Clear</button>`,
    })
    class Host {}
    await render(Host)
    await flush()
    expect(screen.getByTestId('clear')).toHaveAttribute('aria-disabled', 'true')
    const messages = [...error.mock.calls, ...warn.mock.calls].map((call) => String(call[0]))
    error.mockRestore()
    warn.mockRestore()
    expect(messages.some((message) => /SignaturePad/.test(message))).toBe(true)
  })
})
