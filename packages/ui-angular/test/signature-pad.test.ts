import { Component, signal } from '@angular/core'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { Field } from '../src/field'
import { SignaturePad } from '../src/signature-pad'
import type { SignaturePadValue } from '../src/signature-pad'
import { flush, isJSDOM, render, screen } from './helpers'

const SVG_NAMESPACE = 'http://www.w3.org/2000/svg'

const control = () => screen.getByTestId('control')
const paths = () => Array.from(screen.getByTestId('strokes').querySelectorAll('path'))

/** In jsdom the Control has no box: give it 300 by 150 at the origin, as a browser lays it out. */
function layout() {
  if (!isJSDOM) {
    return
  }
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
  await pointer('pointerdown', first[0], first[1], 1)
  for (const [x, y] of rest) {
    await pointer('pointermove', x, y, 1)
  }
  const last = points.at(-1)!
  await pointer('pointerup', last[0], last[1], 0)
}

const PAD = `
  <div hamurFieldRoot>
    <label hamurFieldLabel>Signature</label>
    <div hamurSignaturePadRoot data-testid="root" [minStrokeWidth]="min" [maxStrokeWidth]="max"
      [defaultValue]="defaultValue" (valueChange)="changes.push($event.value)">
      <div hamurSignaturePadControl data-testid="control" style="width: 300px; height: 150px">
        <div hamurSignaturePadGuide>Sign above</div>
        <svg hamurSignaturePadStrokes data-testid="strokes"></svg>
      </div>
      <button hamurSignaturePadClear>Clear</button>
      <button hamurSignaturePadUndo>Undo</button>
      <button hamurSignaturePadRedo>Redo</button>
    </div>
  </div>`

function padHost(options: { min?: number; max?: number; defaultValue?: SignaturePadValue } = {}) {
  @Component({ imports: [SignaturePad, Field], template: PAD })
  class Host {
    min = options.min ?? 1
    max = options.max ?? 3
    defaultValue = options.defaultValue
    changes: SignaturePadValue[] = []
  }
  return Host
}

describe('SignaturePad', () => {
  // Synthetic pointers cannot be captured: jsdom has no capture methods, a browser throws.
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
      if (descriptor) {
        Object.defineProperty(Element.prototype, method, descriptor)
      } else {
        delete (Element.prototype as unknown as Record<string, unknown>)[method]
      }
    })
  })

  it('draws, undoes, redoes and clears from a template', async () => {
    const { user, component } = await render(padHost())
    layout()
    const pad = screen.getByRole('application', { name: 'Signature' })
    expect(pad).toBe(control())
    expect(pad).toHaveAttribute('aria-roledescription', 'signature pad')
    expect(screen.getByRole('button', { name: 'Undo Signature' })).toHaveAttribute(
      'aria-disabled',
      'true',
    )

    await draw([
      [20, 30],
      [60, 40],
      [100, 60],
    ])
    expect(component.changes).toHaveLength(1)
    expect(component.changes[0][0].points.map(({ x, y }) => [x, y])).toEqual([
      [20, 30],
      [60, 40],
      [100, 60],
    ])
    expect(paths()).toHaveLength(1)
    expect(pad).toHaveFocus()

    const undo = screen.getByRole('button', { name: 'Undo Signature' })
    expect(undo).not.toHaveAttribute('aria-disabled')
    await user.click(undo)
    expect(paths()).toHaveLength(0)
    expect(screen.getByRole('status').textContent).toContain('Undone')

    await user.click(screen.getByRole('button', { name: 'Redo Signature' }))
    expect(paths()).toHaveLength(1)

    await user.click(screen.getByRole('button', { name: 'Clear Signature' }))
    expect(paths()).toHaveLength(0)
    expect(screen.getByTestId('root').nextElementSibling).toBe(screen.getByRole('status'))
  })

  it('renders the Strokes paths in the SVG namespace', async () => {
    await render(
      padHost({ defaultValue: [{ pointerType: 'pen', points: [{ x: 50, y: 50, pressure: 1 }] }] }),
    )
    expect(paths()).toHaveLength(1)
    expect(paths()[0].namespaceURI).toBe(SVG_NAMESPACE)
    expect(paths()[0]).toHaveAttribute('fill', 'currentColor')
  })

  // Translated from the neutral suite (`divergences.ts`, signaturePadDivergences).
  it.skipIf(isJSDOM)('renders a one-point stroke as a filled circle of its width', async () => {
    await render(padHost({ min: 6, max: 6 }))

    await draw([[150, 75]])
    const box = (paths()[0] as SVGPathElement).getBBox()
    expect(box.width).toBeCloseTo(6, 0)
    expect(box.height).toBeCloseTo(6, 0)
    expect(box.x + box.width / 2).toBeCloseTo(150, 0)
    expect(box.y + box.height / 2).toBeCloseTo(75, 0)
  })

  it.skipIf(isJSDOM)(
    'renders a pressure-1 pen dot maxStrokeWidth wide and a pressure-0 dot minStrokeWidth wide',
    async () => {
      await render(
        padHost({
          min: 2,
          max: 10,
          defaultValue: [
            { pointerType: 'pen', points: [{ x: 50, y: 50, pressure: 1 }] },
            { pointerType: 'pen', points: [{ x: 150, y: 50, pressure: 0 }] },
          ],
        }),
      )

      const [heavy, light] = paths().map((path) => (path as SVGPathElement).getBBox())
      expect(heavy.width).toBeCloseTo(10, 0)
      expect(light.width).toBeCloseTo(2, 0)
    },
  )

  it('submits the strokes as JSON with format="json"', async () => {
    @Component({
      imports: [SignaturePad],
      template: `<div
        hamurSignaturePadRoot
        name="signature"
        format="json"
        [value]="value()"
        (valueChange)="value.set($event.value)"
      >
        <div hamurSignaturePadControl aria-label="Signature" data-testid="control">
          <svg hamurSignaturePadStrokes data-testid="strokes"></svg>
        </div>
      </div>`,
    })
    class Host {
      value = signal<SignaturePadValue>([])
    }
    const { component } = await render(Host)
    layout()
    const input = document.querySelector('input[name="signature"]') as HTMLInputElement
    expect(input.value).toBe('')

    await draw([
      [10, 10],
      [40, 20],
    ])
    expect(component.value()).toHaveLength(1)
    expect(JSON.parse(input.value)).toEqual(component.value())
  })
})
