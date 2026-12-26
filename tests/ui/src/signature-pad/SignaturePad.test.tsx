import * as React from 'react'
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest'
import {
  SignaturePad,
  getSignatureBounds,
  getSignatureStrokePath,
  isSignatureEmpty,
  signatureToBlob,
  signatureToDataURL,
  signatureToSVG,
} from '@base-ui/react/signature-pad'
import { Fieldset } from '@base-ui/react/fieldset'
import { createRenderer, isJSDOM } from '#test-utils'
import { shadowContainer } from '../neutral/shadow'
import { act, fireEvent, screen, waitFor } from '@mui/internal-test-utils'
import { afterReset, cancelledReset } from '../neutral/formReset'
import {
  Controlled,
  CURVE,
  DEFAULT_WIDTHS,
  DESCRIPTION,
  DIAGONAL,
  DOT,
  DrawOrType,
  HEIGHT,
  InDialog,
  InForm,
  LABEL,
  LINE,
  Pad,
  Page,
  SCRIBBLE,
  Scaled,
  WIDTH,
  announced,
  at,
  button,
  clearButton,
  control,
  coordinates,
  decodeDataURL,
  describedBy,
  details,
  draw,
  entries,
  field,
  focus,
  guide,
  hiddenInput,
  label,
  layout,
  parseSVG,
  paths,
  pointer,
  readImage,
  reasons,
  redoButton,
  root,
  sample,
  settle,
  stateText,
  status,
  strokes,
  stubBox,
  stubPointerCapture,
  undoButton,
  values,
  viewBox,
  wait,
} from './fixtures'
import type { SignatureStroke } from './fixtures'

/**
 * The behavior tests of Signature Pad. Upstream has no signature pad, so this file is the spec
 * (decision 53, `docs/design/log/signature-pad.md`: the 52 decisions, the API and the neutral
 * suite plan, on top of `signature-pad-research.md`): it is written once in the neutral form and
 * runs on every adapter and on the React mirror.
 *
 * The default pad is a 300 by 150 Control with a Guide and Strokes, then Clear, Undo and Redo, in a
 * Field labelled "Signature". Parts are found by `data-testid`, so a broken accessible name fails
 * its own test only. Strokes are drawn with timed pointer events (`firePointer`) sent to the
 * Control, the element that captures the pointer; the capture methods are stubbed, since a
 * synthetic pointer has nothing to capture. jsdom has no layout, so `layout()` gives the Control
 * its box there; tests that need real layout, a canvas or an image decoder run in a browser only.
 */

const refuse = (_value: unknown, eventDetails: any) => eventDetails.cancel()
const lastValue = (spy: { mock: { calls: any[][] } }) =>
  values(spy).at(-1) as readonly SignatureStroke[]
const lastStroke = (spy: { mock: { calls: any[][] } }) => lastValue(spy).at(-1)!
const pathData = () => paths().map((path) => path.getAttribute('d'))
const ONE_STROKE = [
  [30, 40],
  [80, 60],
] as const

const parts = () => [root(), control(), strokes(), guide()]

const dot = (pressure: number): SignatureStroke => ({
  pointerType: 'pen',
  points: [{ x: 100, y: 60, pressure }],
})

const SHORTCUTS: Record<string, Record<string, unknown>> = {
  clear: { key: 'Delete' },
  undo: { key: 'z', ctrlKey: true },
  redo: { key: 'y', ctrlKey: true },
}

/** Draws `count` short strokes, each a press, a move and a release. */
async function drawStrokes(count: number) {
  for (let index = 0; index < count; index += 1) {
    await draw([
      [20 + index * 2, 30],
      [40 + index * 2, 60],
    ])
  }
}

describe('<SignaturePad />', () => {
  const { render, renderToString } = createRenderer()
  let capture: ReturnType<typeof stubPointerCapture>

  beforeEach(() => {
    capture = stubPointerCapture()
  })

  afterEach(() => {
    capture.restore()
  })

  /** Renders, then gives the Control its box in jsdom. */
  async function renderPad(element: any) {
    const result = await render(element)
    layout()
    return result
  }

  describe('roles and names', () => {
    it('renders the Root as a div with no role and the Control as a focusable div with role="application" and the role description "signature pad"', async () => {
      await renderPad(<Pad />)

      expect(root().tagName).toBe('DIV')
      expect(root()).not.toHaveAttribute('role')
      expect(control().tagName).toBe('DIV')
      expect(control()).toHaveAttribute('role', 'application')
      expect(control()).toHaveAttribute('tabindex', '0')
      expect(control()).toHaveAttribute('aria-roledescription', 'signature pad')
      expect(screen.getByRole('application')).toBe(control())
    })

    it('names the Control by the Field label through aria-labelledby', async () => {
      await renderPad(<Pad />)

      expect(label().id).not.toBe('')
      expect(control().getAttribute('aria-labelledby')?.split(' ')).toContain(label().id)
      expect(control()).toHaveAccessibleName(LABEL)
      expect(screen.getByRole('application', { name: LABEL })).toBe(control())
    })

    it('gives the Control no built-in name outside a Field; an aria-label names it', async () => {
      let rendered: Awaited<ReturnType<typeof renderPad>> | undefined
      // An unnamed Control warns (decision 51) once the tick after the commit has passed.
      await expect(async () => {
        rendered = await renderPad(<Pad options={{ field: false }} />)
        await wait(20)
      }).toWarnDev('Control')

      expect(control()).not.toHaveAttribute('aria-label')
      expect(control()).not.toHaveAttribute('aria-labelledby')
      expect(control()).toHaveAccessibleName('')

      await rendered!.setProps({
        options: { field: false, controlProps: { 'aria-label': 'Your signature' } },
      })
      expect(control()).toHaveAccessibleName('Your signature')
    })

    it('describes the Control by the state text "Empty", then the Field description', async () => {
      await renderPad(<Pad options={{ description: true }} />)

      const description = screen.getByTestId('description')
      expect(describedBy()).toEqual([stateText().id, description.id])
      expect(stateText().textContent).toBe('Empty')
      expect(control()).toHaveAccessibleDescription(`Empty ${DESCRIPTION}`)
    })

    it('renders the state text as the Control’s last child, visually hidden', async () => {
      await renderPad(<Pad />)

      expect(stateText().tagName).toBe('SPAN')
      expect(control().lastElementChild).toBe(stateText())
      expect(stateText()).not.toHaveAttribute('aria-hidden')
      expect(stateText().style.width).toBe('1px')
      expect(stateText().style.overflow).toBe('hidden')
    })

    it('says "Signed" in the state text after a stroke, and "Empty" again after a Clear', async () => {
      const { user } = await renderPad(<Pad />)

      await draw(SCRIBBLE)
      expect(stateText().textContent).toBe('Signed')
      await user.click(clearButton())
      expect(stateText().textContent).toBe('Empty')
    })

    it('says "Empty, Required" and then "Signed, Required" with required', async () => {
      await renderPad(<Pad rootProps={{ required: true }} />)

      expect(stateText().textContent).toBe('Empty, Required')
      await draw(SCRIBBLE)
      expect(stateText().textContent).toBe('Signed, Required')
    })

    it('describes the Control by the state text, the description and the error, in that order', async () => {
      await renderPad(<Pad options={{ description: true, error: { match: true } }} />)

      expect(describedBy()).toEqual([
        stateText().id,
        screen.getByTestId('description').id,
        screen.getByTestId('error').id,
      ])
    })

    it('names the buttons "Clear Signature", "Undo Signature" and "Redo Signature", each a type="button" labelled by itself and the Field label', async () => {
      await renderPad(<Pad />)

      expect(button('Clear Signature')).toBe(clearButton())
      expect(button('Undo Signature')).toBe(undoButton())
      expect(button('Redo Signature')).toBe(redoButton())
      ;[
        [clearButton(), 'Clear'],
        [undoButton(), 'Undo'],
        [redoButton(), 'Redo'],
      ].forEach(([element, text]) => {
        const target = element as HTMLElement
        expect(target.tagName).toBe('BUTTON')
        expect(target).toHaveAttribute('type', 'button')
        expect(target).toHaveAttribute('aria-label', text as string)
        expect(target.getAttribute('aria-labelledby')).toBe(`${target.id} ${label().id}`)
      })
    })

    it('names the buttons "Clear", "Undo" and "Redo" outside a Field', async () => {
      await renderPad(
        <Pad options={{ field: false, controlProps: { 'aria-label': 'Signature' } }} />,
      )

      expect(clearButton()).toHaveAccessibleName('Clear')
      expect(undoButton()).toHaveAccessibleName('Undo')
      expect(redoButton()).toHaveAccessibleName('Redo')
    })

    it('an aria-label on a button replaces the label text', async () => {
      await renderPad(<Pad options={{ buttonProps: { clear: { 'aria-label': 'Erase' } } }} />)

      expect(clearButton()).toHaveAccessibleName(`Erase ${LABEL}`)
    })

    it('takes the role description, the state texts and the button names from labels; an undefined override is ignored', async () => {
      await renderPad(
        <Pad
          rootProps={{
            required: true,
            labels: {
              roleDescription: 'drawing area',
              empty: 'Blank',
              required: 'Needed',
              clear: 'Erase',
              undo: undefined,
            },
          }}
        />,
      )

      expect(control()).toHaveAttribute('aria-roledescription', 'drawing area')
      expect(stateText().textContent).toBe('Blank, Needed')
      expect(clearButton()).toHaveAccessibleName(`Erase ${LABEL}`)
      expect(undoButton()).toHaveAccessibleName(`Undo ${LABEL}`)
    })

    it('hides the Strokes svg and the Guide from the accessibility tree, both inside the Control', async () => {
      await renderPad(<Pad />)

      expect(strokes().tagName.toLowerCase()).toBe('svg')
      expect(strokes()).toHaveAttribute('aria-hidden', 'true')
      expect(strokes()).toHaveAttribute('focusable', 'false')
      expect(guide().tagName).toBe('DIV')
      expect(guide()).toHaveAttribute('aria-hidden', 'true')
      expect(control().contains(strokes())).toBe(true)
      expect(control().contains(guide())).toBe(true)
      expect(control()).toHaveAccessibleName(LABEL)
    })

    it('renders one polite, atomic status region as the Root’s next sibling, empty at first', async () => {
      await renderPad(<Pad />)

      expect(status()).toHaveAttribute('role', 'status')
      expect(status()).toHaveAttribute('aria-live', 'polite')
      expect(status()).toHaveAttribute('aria-atomic', 'true')
      expect(announced()).toBe('')
      expect(screen.getAllByRole('status')).toHaveLength(1)
    })

    it('sets no aria-keyshortcuts, aria-required, aria-readonly or aria-valuetext on the Control', async () => {
      await renderPad(<Pad rootProps={{ required: true, readOnly: true, defaultValue: [LINE] }} />)

      expect(control()).not.toHaveAttribute('aria-keyshortcuts')
      expect(control()).not.toHaveAttribute('aria-required')
      expect(control()).not.toHaveAttribute('aria-readonly')
      expect(control()).not.toHaveAttribute('aria-valuetext')
    })

    it('renders a hidden input in the Root, out of the tab order and hidden from the accessibility tree', async () => {
      await renderPad(<Pad rootProps={{ name: 'signature' }} />)

      expect(hiddenInput()).not.toBe(null)
      expect(hiddenInput()).toHaveAttribute('name', 'signature')
      expect(hiddenInput()).toHaveAttribute('tabindex', '-1')
      expect(hiddenInput()).toHaveAttribute('aria-hidden', 'true')
    })
  })

  describe('data attributes', () => {
    it('sets data-empty on the Root, Control, Strokes and Guide while there are no strokes, and data-filled after one', async () => {
      await renderPad(<Pad />)

      parts().forEach((element) => {
        expect(element).toHaveAttribute('data-empty')
        expect(element).not.toHaveAttribute('data-filled')
      })
      await draw(SCRIBBLE)
      parts().forEach((element) => {
        expect(element).not.toHaveAttribute('data-empty')
        expect(element).toHaveAttribute('data-filled')
      })
      expect(field()).toHaveAttribute('data-filled')
    })

    it('sets data-drawing on the Root, Control, Strokes and Guide while a stroke is in progress', async () => {
      await renderPad(<Pad />)

      parts().forEach((element) => expect(element).not.toHaveAttribute('data-drawing'))
      await draw(SCRIBBLE, { release: false })
      parts().forEach((element) => expect(element).toHaveAttribute('data-drawing'))
      await pointer.up(140, 50)
      parts().forEach((element) => expect(element).not.toHaveAttribute('data-drawing'))
    })

    it.each([
      { prop: 'disabled', attribute: 'data-disabled' },
      { prop: 'readOnly', attribute: 'data-readonly' },
      { prop: 'required', attribute: 'data-required' },
    ])(
      'sets $attribute on the Root, Control, Strokes and Guide with $prop',
      async ({ prop, attribute }) => {
        const { setProps } = await renderPad(<Pad rootProps={{}} />)

        expect(root()).not.toHaveAttribute(attribute)
        await setProps({ rootProps: { [prop]: true } })
        ;[root(), control(), strokes(), guide()].forEach((element) => {
          expect(element).toHaveAttribute(attribute)
        })
      },
    )

    it('sets data-disabled on Clear, Undo and Redo while each is unavailable', async () => {
      const { user } = await renderPad(<Pad />)

      expect(clearButton()).toHaveAttribute('data-disabled')
      expect(undoButton()).toHaveAttribute('data-disabled')
      expect(redoButton()).toHaveAttribute('data-disabled')
      await draw(SCRIBBLE)
      expect(clearButton()).not.toHaveAttribute('data-disabled')
      expect(undoButton()).not.toHaveAttribute('data-disabled')
      expect(redoButton()).toHaveAttribute('data-disabled')
      await user.click(undoButton())
      expect(redoButton()).not.toHaveAttribute('data-disabled')
    })
  })

  describe('drawing', () => {
    it('a press, two moves and a release add one stroke whose points are relative to the Control', async () => {
      const onValueChange = vi.fn()
      await renderPad(<Pad rootProps={{ onValueChange }} />)
      if (isJSDOM) {
        stubBox(control(), { left: 40, top: 25, width: WIDTH, height: HEIGHT })
      }

      await draw(SCRIBBLE)
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(lastValue(onValueChange)).toHaveLength(1)
      expect(lastStroke(onValueChange).pointerType).toBe('mouse')
      expect(coordinates(lastStroke(onValueChange))).toEqual([
        [30, 40],
        [80, 60],
        [140, 50],
      ])
      expect(paths()).toHaveLength(1)
    })

    it('calls onValueChange once, at the release, with reason draw', async () => {
      const onValueChange = vi.fn()
      await renderPad(<Pad rootProps={{ onValueChange }} />)

      await draw(SCRIBBLE, { release: false })
      expect(onValueChange).not.toHaveBeenCalled()
      await pointer.up(140, 50)
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(details(onValueChange).reason).toBe('draw')
    })

    it('rounds the coordinates to 0.01', async () => {
      const onValueChange = vi.fn()
      await renderPad(<Pad rootProps={{ onValueChange }} />)

      await draw([
        [10.123, 20.456],
        [50.987, 60.004],
      ])
      expect(coordinates(lastStroke(onValueChange))).toEqual([
        [10.12, 20.46],
        [50.99, 60],
      ])
    })

    it('a press without moves adds a one-point stroke with the pressure of a still pointer', async () => {
      const onValueChange = vi.fn()
      await renderPad(<Pad rootProps={{ onValueChange }} />)

      await draw([[150, 75]])
      expect(onValueChange).toHaveBeenCalledTimes(1)
      const stroke = lastStroke(onValueChange)
      expect(coordinates(stroke)).toEqual([[150, 75]])
      expect(stroke.points[0].pressure).toBeCloseTo(0.5, 2)
      expect(paths()).toHaveLength(1)
      expect(paths()[0].getAttribute('d')).toBe(getSignatureStrokePath(stroke, DEFAULT_WIDTHS))
    })

    it.skipIf(isJSDOM)('renders a one-point stroke as a filled circle of its width', async () => {
      await renderPad(<Pad rootProps={{ minStrokeWidth: 6, maxStrokeWidth: 6 }} />)

      await draw([[150, 75]])
      const box = (paths()[0] as SVGPathElement).getBBox()
      expect(box.width).toBeCloseTo(6, 0)
      expect(box.height).toBeCloseTo(6, 0)
      expect(box.x + box.width / 2).toBeCloseTo(150, 0)
      expect(box.y + box.height / 2).toBeCloseTo(75, 0)
    })

    it('drops a sample within 1 CSS pixel of the stroke’s last kept point', async () => {
      const onValueChange = vi.fn()
      await renderPad(<Pad rootProps={{ onValueChange }} />)

      await draw([
        [10, 10],
        [10.6, 10],
        [11.2, 10],
        [11.8, 10.4],
        [40, 10],
      ])
      expect(coordinates(lastStroke(onValueChange))).toEqual([
        [10, 10],
        [11.2, 10],
        [40, 10],
      ])
    })

    it('adds a point for each coalesced sample of a move', async () => {
      const onValueChange = vi.fn()
      await renderPad(<Pad rootProps={{ onValueChange }} />)

      await pointer.down(10, 10)
      await pointer.move(40, 40, {
        coalescedEvents: [sample(20, 20), sample(30, 30), sample(40, 40)],
      })
      await pointer.up(40, 40)
      expect(coordinates(lastStroke(onValueChange))).toEqual([
        [10, 10],
        [20, 20],
        [30, 30],
        [40, 40],
      ])
    })

    it('counts the move itself when its coalesced list is empty', async () => {
      const onValueChange = vi.fn()
      await renderPad(<Pad rootProps={{ onValueChange }} />)

      await pointer.down(10, 10)
      await pointer.move(40, 40, { coalescedEvents: [] })
      await pointer.up(40, 40)
      expect(coordinates(lastStroke(onValueChange))).toEqual([
        [10, 10],
        [40, 40],
      ])
    })

    it('a press calls preventDefault, focuses the Control and captures the pointer', async () => {
      await renderPad(<Page />)

      expect(control()).not.toHaveFocus()
      expect(await pointer.down(30, 40)).toBe(false)
      expect(control()).toHaveFocus()
      expect(capture.spies.setPointerCapture).toHaveBeenCalledWith(1)
      expect(capture.spies.setPointerCapture.mock.contexts.at(-1)).toBe(control())
    })

    it('renders the stroke in progress with data-drawing before the release', async () => {
      await renderPad(<Pad rootProps={{ defaultValue: [LINE] }} />)

      await draw(SCRIBBLE, { release: false })
      expect(paths()).toHaveLength(2)
      expect(paths()[0]).not.toHaveAttribute('data-drawing')
      expect(paths()[1]).toHaveAttribute('data-drawing')
      await pointer.up(140, 50)
      expect(paths()).toHaveLength(2)
      paths().forEach((path) => expect(path).not.toHaveAttribute('data-drawing'))
    })

    it('appends each stroke to the value', async () => {
      const onValueChange = vi.fn()
      await renderPad(<Pad rootProps={{ onValueChange }} />)

      await draw(SCRIBBLE)
      await draw(ONE_STROKE, { pointerType: 'touch' })
      await draw([[200, 100]], { pointerType: 'pen', pressure: 0.7 })
      expect(lastValue(onValueChange).map((stroke) => stroke.pointerType)).toEqual([
        'mouse',
        'touch',
        'pen',
      ])
      expect(values(onValueChange).map((value: any) => value.length)).toEqual([1, 2, 3])
      expect(paths()).toHaveLength(3)
    })

    it.each([
      { name: 'a right-button press', init: { button: 2, buttons: 2 } },
      { name: 'a middle-button press', init: { button: 1, buttons: 4 } },
      { name: 'a pen eraser press', init: { pointerType: 'pen' as const, button: 5, buttons: 32 } },
    ])('$name draws nothing and is not prevented', async ({ init }) => {
      const onValueChange = vi.fn()
      await renderPad(<Pad rootProps={{ onValueChange }} />)

      expect(await pointer.down(30, 40, init)).toBe(true)
      await pointer.move(80, 60, init)
      await pointer.up(80, 60, init)
      expect(onValueChange).not.toHaveBeenCalled()
      expect(paths()).toHaveLength(0)
      expect(control()).not.toHaveFocus()
    })

    it('a click with no press draws nothing', async () => {
      const onValueChange = vi.fn()
      await renderPad(<Pad rootProps={{ onValueChange }} />)

      await fireEvent.click(control(), at(30, 40))
      await settle()
      expect(onValueChange).not.toHaveBeenCalled()
      expect(paths()).toHaveLength(0)
    })

    it('a press whose onPointerDown calls preventDefault draws nothing', async () => {
      const onValueChange = vi.fn()
      await renderPad(
        <Pad
          rootProps={{ onValueChange }}
          options={{ controlProps: { onPointerDown: (event: Event) => event.preventDefault() } }}
        />,
      )

      await draw(SCRIBBLE)
      expect(onValueChange).not.toHaveBeenCalled()
      expect(paths()).toHaveLength(0)
    })

    it('a press whose onPointerDown filters by pointerType draws only the others', async () => {
      const onValueChange = vi.fn()
      await renderPad(
        <Pad
          rootProps={{ onValueChange }}
          options={{
            controlProps: {
              onPointerDown: (event: PointerEvent) => {
                if (event.pointerType === 'touch') {
                  event.preventDefault()
                }
              },
            },
          }}
        />,
      )

      await draw(SCRIBBLE, { pointerType: 'touch' })
      expect(onValueChange).not.toHaveBeenCalled()
      await draw(SCRIBBLE, { pointerType: 'pen', pressure: 0.5 })
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(lastStroke(onValueChange).pointerType).toBe('pen')
    })
  })

  describe('pointers', () => {
    it('ignores a second pointer while a stroke is in progress', async () => {
      const onValueChange = vi.fn()
      await renderPad(<Pad rootProps={{ onValueChange }} />)

      await pointer.down(30, 40)
      await pointer.move(80, 60)
      expect(await pointer.down(200, 100, { pointerType: 'touch' })).toBe(true)
      await pointer.move(220, 120, { pointerType: 'touch' })
      await pointer.up(220, 120, { pointerType: 'touch' })
      expect(onValueChange).not.toHaveBeenCalled()
      await pointer.move(140, 50)
      await pointer.up(140, 50)
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(lastStroke(onValueChange).pointerType).toBe('mouse')
      expect(coordinates(lastStroke(onValueChange))).toEqual([
        [30, 40],
        [80, 60],
        [140, 50],
      ])
    })

    it('ignores the moves and the release of another pointer id of the same type', async () => {
      const onValueChange = vi.fn()
      await renderPad(<Pad rootProps={{ onValueChange }} />)

      await pointer.down(30, 40, { pointerType: 'touch', pointerId: 7 })
      await pointer.move(200, 100, { pointerType: 'touch', pointerId: 8 })
      await pointer.up(200, 100, { pointerType: 'touch', pointerId: 8 })
      expect(onValueChange).not.toHaveBeenCalled()
      await pointer.move(80, 60, { pointerType: 'touch', pointerId: 7 })
      await pointer.up(80, 60, { pointerType: 'touch', pointerId: 7 })
      expect(coordinates(lastStroke(onValueChange))).toEqual([
        [30, 40],
        [80, 60],
      ])
    })

    it('a pen press during a touch stroke drops the touch stroke and draws the pen’s', async () => {
      const onValueChange = vi.fn()
      await renderPad(<Pad rootProps={{ onValueChange }} />)

      await pointer.down(200, 120, { pointerType: 'touch' })
      await pointer.move(220, 130, { pointerType: 'touch' })
      expect(paths()).toHaveLength(1)
      expect(await pointer.down(30, 40, { pointerType: 'pen', pressure: 0.4 })).toBe(false)
      await pointer.move(80, 60, { pointerType: 'pen', pressure: 0.6 })
      await pointer.move(230, 135, { pointerType: 'touch' })
      await pointer.up(230, 135, { pointerType: 'touch' })
      expect(onValueChange).not.toHaveBeenCalled()
      await pointer.up(80, 60, { pointerType: 'pen' })
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(lastValue(onValueChange)).toHaveLength(1)
      expect(lastStroke(onValueChange).pointerType).toBe('pen')
      expect(coordinates(lastStroke(onValueChange))).toEqual([
        [30, 40],
        [80, 60],
      ])
    })

    it('a touch press during a pen stroke is ignored', async () => {
      const onValueChange = vi.fn()
      await renderPad(<Pad rootProps={{ onValueChange }} />)

      await pointer.down(30, 40, { pointerType: 'pen', pressure: 0.5 })
      await pointer.down(200, 120, { pointerType: 'touch' })
      await pointer.up(200, 120, { pointerType: 'touch' })
      await pointer.move(80, 60, { pointerType: 'pen', pressure: 0.5 })
      await pointer.up(80, 60, { pointerType: 'pen' })
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(lastStroke(onValueChange).pointerType).toBe('pen')
    })

    it('pointercancel drops the stroke in progress and calls no onValueChange', async () => {
      const onValueChange = vi.fn()
      await renderPad(<Pad rootProps={{ onValueChange }} />)

      await draw(SCRIBBLE, { release: false })
      expect(paths()).toHaveLength(1)
      await pointer.cancel()
      expect(paths()).toHaveLength(0)
      expect(root()).not.toHaveAttribute('data-drawing')
      await pointer.up(140, 50)
      await settle()
      expect(onValueChange).not.toHaveBeenCalled()
      expect(undoButton()).toHaveAttribute('aria-disabled', 'true')
    })

    it('lostpointercapture of the stroke’s pointer commits it', async () => {
      const onValueChange = vi.fn()
      await renderPad(<Pad rootProps={{ onValueChange }} />)

      await draw(SCRIBBLE, { release: false })
      await fireEvent.lostPointerCapture(control(), { pointerId: 1, pointerType: 'mouse' })
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(details(onValueChange).reason).toBe('draw')
      expect(coordinates(lastStroke(onValueChange))).toHaveLength(3)
    })

    it('a pointermove with no buttons pressed commits the stroke, and later moves add nothing', async () => {
      const onValueChange = vi.fn()
      await renderPad(<Pad rootProps={{ onValueChange }} />)

      await draw(SCRIBBLE, { release: false })
      await pointer.move(200, 100, { buttons: 0 })
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(details(onValueChange).reason).toBe('draw')
      expect(root()).not.toHaveAttribute('data-drawing')
      await pointer.move(250, 120)
      await pointer.up(250, 120)
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(lastValue(onValueChange)).toHaveLength(1)
    })

    it.each([
      { end: 'a release', run: () => pointer.up(140, 50) },
      { end: 'a cancel', run: () => pointer.cancel() },
    ])('releases the pointer capture after $end', async ({ run }) => {
      await renderPad(<Pad />)

      await draw(SCRIBBLE, { release: false })
      expect(capture.spies.releasePointerCapture).not.toHaveBeenCalled()
      await run()
      expect(capture.spies.releasePointerCapture).toHaveBeenCalledWith(1)
    })

    it('Escape during a stroke drops it, is prevented, and leaves a surrounding Dialog open', async () => {
      const onOpenChange = vi.fn()
      const onValueChange = vi.fn()
      await renderPad(<InDialog onOpenChange={onOpenChange} rootProps={{ onValueChange }} />)

      await draw(SCRIBBLE, { release: false })
      expect(control()).toHaveFocus()
      expect(await fireEvent.keyDown(control(), { key: 'Escape' })).toBe(false)
      await settle()
      expect(paths()).toHaveLength(0)
      expect(onOpenChange).not.toHaveBeenCalled()
      expect(screen.getByTestId('dialog')).toBeInTheDocument()
      await pointer.up(140, 50)
      await settle()
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('Escape when not drawing is not handled and closes the Dialog', async () => {
      const onOpenChange = vi.fn()
      const onValueChange = vi.fn()
      await renderPad(
        <InDialog
          onOpenChange={onOpenChange}
          rootProps={{ defaultValue: [LINE], onValueChange }}
        />,
      )

      await focus(control())
      await fireEvent.keyDown(control(), { key: 'Escape' })
      expect(onOpenChange).toHaveBeenCalledTimes(1)
      expect(onOpenChange.mock.calls[0][0]).toBe(false)
      expect(onValueChange).not.toHaveBeenCalled()
    })
  })

  describe('coordinates', () => {
    it('divides by the box’s scale: a press at the visual centre of a half-size box stores the layout centre', async () => {
      const onValueChange = vi.fn()
      await renderPad(<Pad rootProps={{ onValueChange }} />)
      stubBox(control(), {
        left: 10,
        top: 20,
        width: WIDTH / 2,
        height: HEIGHT / 2,
        offsetWidth: WIDTH,
        offsetHeight: HEIGHT,
      })

      await draw([
        [75, 37.5],
        [100, 50],
      ])
      expect(coordinates(lastStroke(onValueChange))).toEqual([
        [150, 75],
        [200, 100],
      ])
    })

    it('measures the box again at each stroke start', async () => {
      const onValueChange = vi.fn()
      await renderPad(<Pad rootProps={{ onValueChange }} />)
      stubBox(control(), { left: 0, top: 0, width: WIDTH, height: HEIGHT })

      await draw([[30, 40]])
      stubBox(control(), { left: 100, top: 50, width: WIDTH, height: HEIGHT })
      await draw([[30, 40]])
      expect(lastValue(onValueChange).map(coordinates)).toEqual([[[30, 40]], [[30, 40]]])
    })

    it.skipIf(isJSDOM)(
      'inside a container scaled by 0.5, a press at the visual centre stores the centre of the Control’s layout box',
      async () => {
        const onValueChange = vi.fn()
        await render(<Scaled rootProps={{ onValueChange }} />)

        const box = control().getBoundingClientRect()
        expect(box.width).toBeCloseTo(WIDTH / 2, 0)
        await draw([[box.width / 2, box.height / 2]])
        const [[x, y]] = coordinates(lastStroke(onValueChange))
        expect(x).toBeCloseTo(WIDTH / 2, 1)
        expect(y).toBeCloseTo(HEIGHT / 2, 1)
      },
    )

    it.skipIf(isJSDOM)('measures from the padding box, inside the borders', async () => {
      const onValueChange = vi.fn()
      await render(
        <Pad
          rootProps={{ onValueChange }}
          options={{ controlProps: { style: { border: '6px solid', boxSizing: 'content-box' } } }}
        />,
      )

      await draw([[6 + 20, 6 + 30]])
      expect(coordinates(lastStroke(onValueChange))).toEqual([[20, 30]])
    })

    it('keeps the points of a stroke that leaves the box, and the Strokes svg clips them', async () => {
      const onValueChange = vi.fn()
      await renderPad(<Pad rootProps={{ onValueChange }} />)

      await draw([
        [280, 75],
        [320, 75],
        [350, 160],
        [-20, -10],
      ])
      expect(coordinates(lastStroke(onValueChange))).toEqual([
        [280, 75],
        [320, 75],
        [350, 160],
        [-20, -10],
      ])
      expect(strokes().style.overflow).toBe('hidden')
    })

    it('ignores dir: the same press stores the same point in a right-to-left page', async () => {
      const onValueChange = vi.fn()
      await renderPad(
        <div dir="rtl">
          <Pad rootProps={{ onValueChange }} />
        </div>,
      )

      await draw([[30, 40]])
      expect(coordinates(lastStroke(onValueChange))).toEqual([[30, 40]])
    })
  })

  describe('pressure and width', () => {
    it('a pen stroke stores the events’ pressure', async () => {
      const onValueChange = vi.fn()
      await renderPad(<Pad rootProps={{ onValueChange }} />)

      await draw(SCRIBBLE, { pointerType: 'pen', pressure: [0.2, 0.6, 0.9] })
      const pressures = lastStroke(onValueChange).points.map((entry) => entry.pressure)
      expect(pressures).toHaveLength(3)
      expect(pressures[0]).toBeCloseTo(0.2, 2)
      expect(pressures[1]).toBeCloseTo(0.6, 2)
      expect(pressures[2]).toBeCloseTo(0.9, 2)
    })

    it.each([{ pointerType: 'mouse' as const }, { pointerType: 'touch' as const }])(
      'a $pointerType stroke stores a pressure simulated from speed: lighter as the moves speed up',
      async ({ pointerType }) => {
        const onValueChange = vi.fn()
        await renderPad(<Pad rootProps={{ onValueChange }} />)

        await pointer.down(10, 75, { pointerType, pressure: 0.5 })
        for (let index = 1; index <= 5; index += 1) {
          await pointer.move(10 + index * 2, 75, { pointerType, step: 20 })
        }
        for (let index = 1; index <= 5; index += 1) {
          await pointer.move(20 + index * 40, 75, { pointerType, step: 8 })
        }
        await pointer.up(220, 75, { pointerType })
        const stroke = lastStroke(onValueChange)
        expect(stroke.pointerType).toBe(pointerType)
        expect(stroke.points).toHaveLength(11)
        stroke.points.forEach((entry) => {
          expect(entry.pressure).toBeGreaterThanOrEqual(0)
          expect(entry.pressure).toBeLessThanOrEqual(1)
        })
        expect(stroke.points[10].pressure).toBeLessThan(stroke.points[5].pressure)
      },
    )

    it('ignores the event pressure of a mouse: a still press stores 0.5', async () => {
      const onValueChange = vi.fn()
      await renderPad(<Pad rootProps={{ onValueChange }} />)

      await draw([[30, 40]], { pressure: 1 })
      expect(lastStroke(onValueChange).points[0].pressure).toBeCloseTo(0.5, 2)
    })

    it('draws each stroke with the default widths, 1 and 3', async () => {
      await renderPad(<Pad rootProps={{ defaultValue: [LINE, DOT] }} />)

      expect(pathData()).toEqual([
        getSignatureStrokePath(LINE, DEFAULT_WIDTHS),
        getSignatureStrokePath(DOT, DEFAULT_WIDTHS),
      ])
    })

    it('changing minStrokeWidth and maxStrokeWidth re-renders the existing strokes', async () => {
      const { setProps } = await renderPad(<Pad rootProps={{ defaultValue: [LINE, DOT] }} />)

      const before = pathData()
      await setProps({
        rootProps: { defaultValue: [LINE, DOT], minStrokeWidth: 2, maxStrokeWidth: 8 },
      })
      const widths = { minStrokeWidth: 2, maxStrokeWidth: 8 }
      expect(pathData()).toEqual([
        getSignatureStrokePath(LINE, widths),
        getSignatureStrokePath(DOT, widths),
      ])
      expect(pathData()).not.toEqual(before)
    })

    it('a point is minStrokeWidth wide at pressure 0 and maxStrokeWidth wide at pressure 1', () => {
      const widths = { minStrokeWidth: 1, maxStrokeWidth: 9 }

      const light = getSignatureBounds([dot(0)], widths)!
      expect(light.width).toBeCloseTo(1, 1)
      expect(light.height).toBeCloseTo(1, 1)
      const heavy = getSignatureBounds([dot(1)], widths)!
      expect(heavy.x).toBeCloseTo(95.5, 1)
      expect(heavy.y).toBeCloseTo(55.5, 1)
      expect(heavy.width).toBeCloseTo(9, 1)
      expect(heavy.height).toBeCloseTo(9, 1)
      const middle = getSignatureBounds([dot(0.5)], widths)!
      expect(middle.width).toBeGreaterThan(1)
      expect(middle.width).toBeLessThan(9)
    })

    it('equal minStrokeWidth and maxStrokeWidth draw a constant width whatever the pressure', () => {
      const widths = { minStrokeWidth: 4, maxStrokeWidth: 4 }
      const stroke: SignatureStroke = {
        pointerType: 'pen',
        points: [
          { x: 20, y: 50, pressure: 0 },
          { x: 80, y: 50, pressure: 0.5 },
          { x: 140, y: 50, pressure: 1 },
        ],
      }

      const bounds = getSignatureBounds([stroke], widths)!
      expect(bounds.height).toBeCloseTo(4, 1)
      expect(bounds.width).toBeCloseTo(124, 1)
    })

    it.skipIf(isJSDOM)(
      'renders a pressure-1 pen dot maxStrokeWidth wide and a pressure-0 dot minStrokeWidth wide',
      async () => {
        await render(
          <Pad
            rootProps={{
              minStrokeWidth: 2,
              maxStrokeWidth: 10,
              defaultValue: [
                { pointerType: 'pen', points: [{ x: 50, y: 50, pressure: 1 }] },
                { pointerType: 'pen', points: [{ x: 150, y: 50, pressure: 0 }] },
              ],
            }}
          />,
        )

        const [heavy, light] = paths().map((path) => (path as SVGPathElement).getBBox())
        expect(heavy.width).toBeCloseTo(10, 0)
        expect(light.width).toBeCloseTo(2, 0)
      },
    )
  })

  describe('rendering', () => {
    it('renders one path per stroke, in order, each filled with currentColor', async () => {
      await renderPad(<Pad rootProps={{ defaultValue: [LINE, CURVE, DOT] }} />)

      expect(paths()).toHaveLength(3)
      paths().forEach((path) => expect(path).toHaveAttribute('fill', 'currentColor'))
      expect(pathData()).toEqual(
        [LINE, CURVE, DOT].map((stroke) => getSignatureStrokePath(stroke, DEFAULT_WIDTHS)),
      )
    })

    it('lays the Strokes svg over the Control and lets pointer events through', async () => {
      await renderPad(<Pad />)

      const style = strokes().style
      expect(style.position).toBe('absolute')
      expect([style.top, style.right, style.bottom, style.left]).toEqual([
        '0px',
        '0px',
        '0px',
        '0px',
      ])
      expect(style.width).toBe('100%')
      expect(style.height).toBe('100%')
      expect(style.overflow).toBe('hidden')
      expect(style.pointerEvents).toBe('none')
    })

    it('merges the app’s style and className on the Strokes', async () => {
      await renderPad(
        <Pad options={{ strokesProps: { className: 'ink', style: { color: 'red' } } }} />,
      )

      expect(strokes()).toHaveClass('ink')
      expect(strokes().style.color).toBe('red')
      expect(strokes().style.position).toBe('absolute')
    })

    it.skipIf(isJSDOM)('keeps every path’s data when the Control is resized', async () => {
      const { setProps } = await render(<Pad rootProps={{ defaultValue: [LINE, CURVE] }} />)

      const before = pathData()
      await setProps({ options: { controlProps: { style: { width: 600, height: 300 } } } })
      await wait(50)
      expect(control().getBoundingClientRect().width).toBeCloseTo(600, 0)
      expect(pathData()).toEqual(before)
    })

    it('renders nothing in the Strokes while empty', async () => {
      await renderPad(<Pad />)

      expect(paths()).toHaveLength(0)
    })
  })

  describe('undo, redo and clear', () => {
    it('Undo removes the last stroke and Redo puts it back, with reasons undo-press and redo-press', async () => {
      const onValueChange = vi.fn()
      const { user } = await renderPad(<Pad rootProps={{ onValueChange, defaultValue: [LINE] }} />)

      await draw(SCRIBBLE)
      const drawn = lastStroke(onValueChange)
      await user.click(undoButton())
      expect(lastValue(onValueChange)).toEqual([LINE])
      expect(details(onValueChange).reason).toBe('undo-press')
      expect(paths()).toHaveLength(1)
      await user.click(redoButton())
      expect(lastValue(onValueChange)).toEqual([LINE, drawn])
      expect(details(onValueChange).reason).toBe('redo-press')
      expect(paths()).toHaveLength(2)
    })

    it('a new stroke empties the redo stack', async () => {
      const { user } = await renderPad(<Pad />)

      await draw(SCRIBBLE)
      await user.click(undoButton())
      expect(redoButton()).not.toHaveAttribute('aria-disabled')
      await draw(ONE_STROKE)
      expect(redoButton()).toHaveAttribute('aria-disabled', 'true')
    })

    it('Clear empties the pad, with reason clear-press, and Undo restores every stroke', async () => {
      const onValueChange = vi.fn()
      const { user } = await renderPad(<Pad rootProps={{ onValueChange, defaultValue: [LINE] }} />)

      await draw(SCRIBBLE)
      const before = lastValue(onValueChange)
      await user.click(clearButton())
      expect(lastValue(onValueChange)).toEqual([])
      expect(details(onValueChange).reason).toBe('clear-press')
      expect(paths()).toHaveLength(0)
      await user.click(undoButton())
      expect(lastValue(onValueChange)).toEqual(before)
      expect(paths()).toHaveLength(2)
      await user.click(redoButton())
      expect(lastValue(onValueChange)).toEqual([])
    })

    it('Undo, Redo and Clear each count as one step', async () => {
      const onValueChange = vi.fn()
      const { user } = await renderPad(<Pad rootProps={{ onValueChange }} />)

      await draw(SCRIBBLE)
      await draw(ONE_STROKE)
      await user.click(clearButton())
      await user.click(undoButton())
      await user.click(undoButton())
      expect(lastValue(onValueChange)).toHaveLength(1)
      await user.click(undoButton())
      expect(lastValue(onValueChange)).toEqual([])
      expect(undoButton()).toHaveAttribute('aria-disabled', 'true')
      await user.click(redoButton())
      await user.click(redoButton())
      await user.click(redoButton())
      expect(lastValue(onValueChange)).toEqual([])
      expect(redoButton()).toHaveAttribute('aria-disabled', 'true')
      expect(values(onValueChange).map((value: any) => value.length)).toEqual([
        1, 2, 0, 2, 1, 0, 1, 2, 0,
      ])
    })

    it.each([
      { name: 'Ctrl+Z', init: { key: 'z', ctrlKey: true } },
      { name: 'Cmd+Z', init: { key: 'z', metaKey: true } },
    ])('$name on the Control undoes, reason keyboard, and is prevented', async ({ init }) => {
      const onValueChange = vi.fn()
      await renderPad(<Pad rootProps={{ onValueChange }} />)

      await draw(SCRIBBLE)
      expect(control()).toHaveFocus()
      expect(await fireEvent.keyDown(control(), init)).toBe(false)
      expect(lastValue(onValueChange)).toEqual([])
      expect(details(onValueChange).reason).toBe('keyboard')
    })

    it.each([
      { name: 'Ctrl+Shift+Z', init: { key: 'Z', ctrlKey: true, shiftKey: true } },
      { name: 'Cmd+Shift+Z', init: { key: 'Z', metaKey: true, shiftKey: true } },
      { name: 'Ctrl+Y', init: { key: 'y', ctrlKey: true } },
    ])('$name on the Control redoes, reason keyboard, and is prevented', async ({ init }) => {
      const onValueChange = vi.fn()
      await renderPad(<Pad rootProps={{ onValueChange }} />)

      await draw(SCRIBBLE)
      const drawn = lastValue(onValueChange)
      await fireEvent.keyDown(control(), { key: 'z', ctrlKey: true })
      expect(lastValue(onValueChange)).toEqual([])
      expect(await fireEvent.keyDown(control(), init)).toBe(false)
      expect(lastValue(onValueChange)).toEqual(drawn)
      expect(details(onValueChange).reason).toBe('keyboard')
    })

    it.each([{ key: 'Delete' }, { key: 'Backspace' }])(
      '$key on the Control clears, reason keyboard, is prevented, and can be undone',
      async ({ key }) => {
        const onValueChange = vi.fn()
        await renderPad(<Pad rootProps={{ onValueChange, defaultValue: [LINE, CURVE] }} />)

        await focus(control())
        expect(await fireEvent.keyDown(control(), { key })).toBe(false)
        expect(lastValue(onValueChange)).toEqual([])
        expect(details(onValueChange).reason).toBe('keyboard')
        await fireEvent.keyDown(control(), { key: 'z', ctrlKey: true })
        expect(lastValue(onValueChange)).toEqual([LINE, CURVE])
      },
    )

    it('the shortcuts work typed as keys', async () => {
      const onValueChange = vi.fn()
      const { user } = await renderPad(<Pad rootProps={{ onValueChange }} />)

      await draw(SCRIBBLE)
      await user.keyboard('{Control>}z{/Control}')
      expect(lastValue(onValueChange)).toHaveLength(0)
      await user.keyboard('{Control>}{Shift>}Z{/Shift}{/Control}')
      expect(lastValue(onValueChange)).toHaveLength(1)
      await user.keyboard('{Meta>}z{/Meta}')
      expect(lastValue(onValueChange)).toHaveLength(0)
      await user.keyboard('{Control>}y{/Control}')
      expect(lastValue(onValueChange)).toHaveLength(1)
      await user.keyboard('{Backspace}')
      expect(lastValue(onValueChange)).toHaveLength(0)
      expect(control()).toHaveFocus()
    })

    it('a held Ctrl+Z undoes step by step', async () => {
      const onValueChange = vi.fn()
      await renderPad(<Pad rootProps={{ onValueChange }} />)

      await drawStrokes(3)
      await fireEvent.keyDown(control(), { key: 'z', ctrlKey: true })
      await fireEvent.keyDown(control(), { key: 'z', ctrlKey: true, repeat: true })
      await fireEvent.keyDown(control(), { key: 'z', ctrlKey: true, repeat: true })
      expect(values(onValueChange).map((value: any) => value.length)).toEqual([1, 2, 3, 2, 1, 0])
    })

    it('the shortcuts change nothing when there is nothing to undo, redo or clear', async () => {
      const onValueChange = vi.fn()
      await renderPad(<Pad rootProps={{ onValueChange }} />)

      await focus(control())
      await fireEvent.keyDown(control(), { key: 'z', ctrlKey: true })
      await fireEvent.keyDown(control(), { key: 'y', ctrlKey: true })
      await fireEvent.keyDown(control(), { key: 'Delete' })
      await settle()
      expect(onValueChange).not.toHaveBeenCalled()
      expect(announced()).toBe('')
    })

    it.each([
      { name: 'Z without a modifier', init: { key: 'z' } },
      { name: 'Alt+Z', init: { key: 'z', altKey: true } },
      { name: 'Tab', init: { key: 'Tab' } },
      { name: 'Enter', init: { key: 'Enter' } },
      { name: 'ArrowLeft', init: { key: 'ArrowLeft' } },
    ])('$name on the Control is not handled', async ({ init }) => {
      const onValueChange = vi.fn()
      await renderPad(<Pad rootProps={{ onValueChange, defaultValue: [LINE] }} />)

      await focus(control())
      expect(await fireEvent.keyDown(control(), init)).toBe(true)
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('a shortcut leaves focus on the Control; a button leaves focus on the button', async () => {
      const { user } = await renderPad(<Pad rootProps={{ defaultValue: [LINE, CURVE] }} />)

      await focus(control())
      await user.keyboard('{Control>}z{/Control}')
      expect(control()).toHaveFocus()
      await user.click(clearButton())
      expect(clearButton()).toHaveFocus()
      expect(clearButton()).toHaveAttribute('aria-disabled', 'true')
      await user.click(undoButton())
      expect(undoButton()).toHaveFocus()
    })

    it('actionsRef clear(), undo() and redo() change the value with reason imperative-action and return whether it changed', async () => {
      const onValueChange = vi.fn()
      const actionsRef = React.createRef<any>()
      await renderPad(<Pad rootProps={{ onValueChange, actionsRef, defaultValue: [LINE] }} />)

      const results: boolean[] = []
      await act(async () => {
        results.push(actionsRef.current.redo())
      })
      await act(async () => {
        results.push(actionsRef.current.clear())
      })
      expect(lastValue(onValueChange)).toEqual([])
      await act(async () => {
        results.push(actionsRef.current.clear())
      })
      await act(async () => {
        results.push(actionsRef.current.undo())
      })
      expect(lastValue(onValueChange)).toEqual([LINE])
      await act(async () => {
        results.push(actionsRef.current.undo())
      })
      await act(async () => {
        results.push(actionsRef.current.redo())
      })
      expect(lastValue(onValueChange)).toEqual([])
      expect(results).toEqual([false, true, false, true, false, true])
      expect(reasons(onValueChange)).toEqual([
        'imperative-action',
        'imperative-action',
        'imperative-action',
      ])
    })

    it('keeps every step: 105 strokes are undone one by one', async () => {
      const actionsRef = React.createRef<any>()
      await renderPad(<Pad rootProps={{ actionsRef }} />)

      await drawStrokes(105)
      expect(paths()).toHaveLength(105)
      let undone = 0
      await act(async () => {
        while (actionsRef.current.undo()) {
          undone += 1
        }
      })
      expect(undone).toBe(105)
      expect(paths()).toHaveLength(0)
    })
  })

  describe('announcements', () => {
    it.each([
      { action: 'clear', via: 'button', text: 'Signature cleared' },
      { action: 'undo', via: 'button', text: 'Undone' },
      { action: 'redo', via: 'button', text: 'Redone' },
      { action: 'clear', via: 'key', text: 'Signature cleared' },
      { action: 'undo', via: 'key', text: 'Undone' },
      { action: 'redo', via: 'key', text: 'Redone' },
      { action: 'clear', via: 'actionsRef', text: 'Signature cleared' },
      { action: 'undo', via: 'actionsRef', text: 'Undone' },
      { action: 'redo', via: 'actionsRef', text: 'Redone' },
    ])('announces "$text" after a $action by $via', async ({ action, via, text }) => {
      const actionsRef = React.createRef<any>()
      const { user } = await renderPad(<Pad rootProps={{ actionsRef }} />)

      await draw(SCRIBBLE)
      if (action === 'redo') {
        await act(async () => {
          actionsRef.current.undo()
        })
        await waitFor(() => {
          expect(announced()).toBe('Undone')
        })
      }
      if (via === 'button') {
        const target =
          action === 'clear' ? clearButton() : action === 'undo' ? undoButton() : redoButton()
        await user.click(target)
      } else if (via === 'key') {
        await focus(control())
        await fireEvent.keyDown(control(), SHORTCUTS[action])
      } else {
        await act(async () => {
          actionsRef.current[action]()
        })
      }
      await waitFor(() => {
        expect(announced()).toBe(text)
      })
    })

    it('a stroke announces nothing', async () => {
      await renderPad(<Pad />)

      await draw(SCRIBBLE)
      await settle()
      expect(announced()).toBe('')
    })

    it('changes the region text when the same text is announced twice', async () => {
      const { user } = await renderPad(<Pad />)

      await drawStrokes(2)
      await user.click(undoButton())
      await waitFor(() => {
        expect(announced()).toBe('Undone')
      })
      await settle()
      const records: MutationRecord[] = []
      const observer = new MutationObserver((mutations) => records.push(...mutations))
      observer.observe(status(), { subtree: true, childList: true, characterData: true })
      onTestFinished(() => observer.disconnect())

      await user.click(undoButton())
      await settle()
      records.push(...observer.takeRecords())
      expect(records.length).toBeGreaterThan(0)
      expect(announced()).toBe('Undone')
    })

    it('takes the announced texts from labels', async () => {
      const { user } = await renderPad(
        <Pad
          rootProps={{ labels: { cleared: 'Erased', undone: 'Step back', redone: undefined } }}
        />,
      )

      await draw(SCRIBBLE)
      await user.click(clearButton())
      await waitFor(() => {
        expect(announced()).toBe('Erased')
      })
      await user.click(undoButton())
      await waitFor(() => {
        expect(announced()).toBe('Step back')
      })
      await user.click(redoButton())
      await waitFor(() => {
        expect(announced()).toBe('Redone')
      })
    })
  })

  describe('unavailable buttons', () => {
    it('on an empty pad Clear and Undo are aria-disabled and stay in the tab order', async () => {
      const { user } = await renderPad(<Page />)

      expect(clearButton()).toHaveAttribute('aria-disabled', 'true')
      expect(undoButton()).toHaveAttribute('aria-disabled', 'true')
      ;[clearButton(), undoButton(), redoButton()].forEach((element) => {
        expect(element).not.toHaveAttribute('disabled')
      })
      await focus(control())
      await user.tab()
      expect(clearButton()).toHaveFocus()
      await user.tab()
      expect(undoButton()).toHaveFocus()
      await user.tab()
      expect(redoButton()).toHaveFocus()
    })

    it('Redo is unavailable until an Undo', async () => {
      const { user } = await renderPad(<Pad />)

      await draw(SCRIBBLE)
      expect(clearButton()).not.toHaveAttribute('aria-disabled')
      expect(undoButton()).not.toHaveAttribute('aria-disabled')
      expect(redoButton()).toHaveAttribute('aria-disabled', 'true')
      await user.click(undoButton())
      expect(redoButton()).not.toHaveAttribute('aria-disabled')
      expect(undoButton()).toHaveAttribute('aria-disabled', 'true')
      expect(clearButton()).toHaveAttribute('aria-disabled', 'true')
    })

    it('activating Undo from the keyboard until nothing is left keeps focus on it', async () => {
      const onValueChange = vi.fn()
      const { user } = await renderPad(<Pad rootProps={{ onValueChange }} />)

      await drawStrokes(2)
      await focus(undoButton())
      await user.keyboard('{Enter}')
      await user.keyboard(' ')
      expect(lastValue(onValueChange)).toEqual([])
      expect(undoButton()).toHaveFocus()
      expect(undoButton()).toHaveAttribute('aria-disabled', 'true')
      await user.keyboard('{Enter}')
      expect(onValueChange).toHaveBeenCalledTimes(4)
      expect(undoButton()).toHaveFocus()
    })

    it.each([{ name: 'Clear' }, { name: 'Undo' }, { name: 'Redo' }])(
      'a click on an unavailable $name changes nothing and announces nothing',
      async ({ name }) => {
        const onValueChange = vi.fn()
        const { user } = await renderPad(<Pad rootProps={{ onValueChange }} />)

        await user.click(button(`${name} ${LABEL}`))
        await settle()
        expect(onValueChange).not.toHaveBeenCalled()
        expect(announced()).toBe('')
      },
    )

    it.each([{ prop: 'disabled' }, { prop: 'readOnly' }])(
      'Clear, Undo and Redo are aria-disabled on a $prop pad with strokes',
      async ({ prop }) => {
        const { setProps } = await renderPad(<Pad rootProps={{ defaultValue: [LINE] }} />)

        expect(clearButton()).not.toHaveAttribute('aria-disabled')
        await setProps({ rootProps: { defaultValue: [LINE], [prop]: true } })
        ;[clearButton(), undoButton(), redoButton()].forEach((element) => {
          expect(element).toHaveAttribute('aria-disabled', 'true')
          expect(element).toHaveAttribute('data-disabled')
        })
      },
    )

    it('focusableWhenDisabled={false} makes an unavailable button natively disabled', async () => {
      await renderPad(
        <Pad options={{ buttonProps: { clear: { focusableWhenDisabled: false } } }} />,
      )

      expect(clearButton()).toHaveAttribute('disabled')
      await draw(SCRIBBLE)
      expect(clearButton()).not.toHaveAttribute('disabled')
    })
  })

  describe('controlled value', () => {
    it('renders the app’s strokes', async () => {
      await renderPad(<Pad rootProps={{ value: [LINE, CURVE] }} />)

      expect(pathData()).toEqual([
        getSignatureStrokePath(LINE, DEFAULT_WIDTHS),
        getSignatureStrokePath(CURVE, DEFAULT_WIDTHS),
      ])
      expect(stateText().textContent).toBe('Signed')
    })

    it('does not keep a stroke the app ignores', async () => {
      const onValueChange = vi.fn()
      await renderPad(<Pad rootProps={{ value: [LINE], onValueChange }} />)

      await draw(SCRIBBLE)
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(lastValue(onValueChange)).toHaveLength(2)
      expect(lastValue(onValueChange)[0]).toEqual(LINE)
      await settle()
      expect(paths()).toHaveLength(1)
      expect(pathData()).toEqual([getSignatureStrokePath(LINE, DEFAULT_WIDTHS)])
    })

    it('an app that keeps each change can undo and redo it', async () => {
      const onValueChange = vi.fn()
      const { user } = await renderPad(
        <Controlled initial={[LINE]} rootProps={{ onValueChange }} />,
      )

      await draw(SCRIBBLE)
      expect(paths()).toHaveLength(2)
      await user.click(undoButton())
      expect(pathData()).toEqual([getSignatureStrokePath(LINE, DEFAULT_WIDTHS)])
      await user.click(redoButton())
      expect(paths()).toHaveLength(2)
      expect(reasons(onValueChange)).toEqual(['draw', 'undo-press', 'redo-press'])
    })

    it('a value changed from outside empties the history', async () => {
      const { user } = await renderPad(<Controlled />)

      await draw(SCRIBBLE)
      await draw(ONE_STROKE)
      await user.click(undoButton())
      expect(undoButton()).not.toHaveAttribute('aria-disabled')
      expect(redoButton()).not.toHaveAttribute('aria-disabled')
      await user.click(button('Replace'))
      expect(pathData()).toEqual([getSignatureStrokePath(DOT, DEFAULT_WIDTHS)])
      expect(undoButton()).toHaveAttribute('aria-disabled', 'true')
      expect(redoButton()).toHaveAttribute('aria-disabled', 'true')
    })

    it('a stroke in progress survives an outside change and is appended to the new value', async () => {
      const onValueChange = vi.fn()
      const { setProps } = await renderPad(<Pad rootProps={{ value: [LINE], onValueChange }} />)

      await draw(SCRIBBLE, { release: false })
      await setProps({ rootProps: { value: [DOT], onValueChange } })
      expect(paths()).toHaveLength(2)
      expect(paths()[0].getAttribute('d')).toBe(getSignatureStrokePath(DOT, DEFAULT_WIDTHS))
      expect(paths()[1]).toHaveAttribute('data-drawing')
      await pointer.up(140, 50)
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(lastValue(onValueChange)).toHaveLength(2)
      expect(lastValue(onValueChange)[0]).toEqual(DOT)
      expect(coordinates(lastStroke(onValueChange))).toEqual([
        [30, 40],
        [80, 60],
        [140, 50],
      ])
    })

    it('renders defaultValue and keeps its own strokes when defaultValue changes', async () => {
      const { setProps } = await renderPad(<Pad rootProps={{ defaultValue: [LINE] }} />)

      expect(paths()).toHaveLength(1)
      await setProps({ rootProps: { defaultValue: [LINE, CURVE, DOT] } })
      expect(paths()).toHaveLength(1)
    })
  })

  describe('form and Field', () => {
    it('format="json" submits the strokes as JSON, and an empty string while empty', async () => {
      const { user } = await renderPad(<InForm rootProps={{ name: 'signature', format: 'json' }} />)

      expect(entries()).toEqual([['signature', '']])
      expect(hiddenInput().value).toBe('')
      await draw(SCRIBBLE)
      const [[name, submitted]] = entries()
      expect(name).toBe('signature')
      const parsed = JSON.parse(submitted as string)
      expect(parsed).toHaveLength(1)
      expect(parsed[0].pointerType).toBe('mouse')
      expect(coordinates(parsed[0])).toEqual([
        [30, 40],
        [80, 60],
        [140, 50],
      ])
      await user.click(clearButton())
      expect(entries()).toEqual([['signature', '']])
    })

    it('format="svg" submits an SVG data URL with one path per stroke', async () => {
      await renderPad(
        <InForm rootProps={{ name: 'signature', format: 'svg', defaultValue: [LINE, DOT] }} />,
      )

      const submitted = hiddenInput().value
      expect(submitted.startsWith('data:image/svg+xml')).toBe(true)
      const svg = parseSVG(decodeDataURL(submitted))
      expect(svg.tagName.toLowerCase()).toBe('svg')
      expect(
        Array.from(svg.querySelectorAll('path')).map((path) => path.getAttribute('d')),
      ).toEqual(pathData())
    })

    it('format="svg" submits an empty string while empty', async () => {
      await renderPad(<InForm rootProps={{ name: 'signature', format: 'svg' }} />)

      expect(entries()).toEqual([['signature', '']])
    })

    it.skipIf(isJSDOM)(
      'submits a PNG data URL by default after a stroke, and an empty string while empty',
      async () => {
        const { user } = await render(<InForm rootProps={{ name: 'signature' }} />)

        expect(hiddenInput().value).toBe('')
        await draw(SCRIBBLE)
        await waitFor(() => {
          expect(hiddenInput().value.startsWith('data:image/png;base64,')).toBe(true)
        })
        await user.click(clearButton())
        await waitFor(() => {
          expect(hiddenInput().value).toBe('')
        })
      },
    )

    it.skipIf(isJSDOM).each([
      { format: 'jpeg', prefix: 'data:image/jpeg;base64,' },
      { format: 'webp', prefix: 'data:image/webp;base64,' },
    ])('format="$format" submits a $prefix URL', async ({ format, prefix }) => {
      await render(<InForm rootProps={{ name: 'signature', format, defaultValue: [LINE] }} />)

      await waitFor(() => {
        expect(hiddenInput().value.startsWith(prefix)).toBe(true)
      })
    })

    it('submits nothing without a name', async () => {
      await renderPad(<InForm rootProps={{ format: 'json', defaultValue: [LINE] }} />)

      expect(entries()).toEqual([])
    })

    it('passes form through to the hidden input', async () => {
      await renderPad(
        <div>
          <form data-testid="form" id="lease-form" />
          <Pad
            rootProps={{
              name: 'signature',
              form: 'lease-form',
              format: 'json',
              defaultValue: [DOT],
            }}
          />
        </div>,
      )

      expect(hiddenInput()).toHaveAttribute('form', 'lease-form')
      expect(entries()).toHaveLength(1)
      expect(JSON.parse(entries()[0][1] as string)).toEqual([DOT])
    })

    it('required: the empty hidden input is valueMissing; a stroke fills it', async () => {
      await renderPad(<Pad rootProps={{ name: 'signature', format: 'json', required: true }} />)

      expect(hiddenInput()).toHaveAttribute('required')
      expect(hiddenInput().validity.valueMissing).toBe(true)
      await draw(SCRIBBLE)
      expect(hiddenInput().validity.valueMissing).toBe(false)
    })

    it('required blocks an empty submit, marks the Field invalid and focuses the Control', async () => {
      const onSubmit = vi.fn()
      const { user } = await renderPad(
        <InForm
          onSubmit={onSubmit}
          rootProps={{ name: 'signature', format: 'json', required: true }}
          options={{ field: { name: 'signature' } }}
        />,
      )

      expect(field()).not.toHaveAttribute('data-invalid')
      await user.click(button('Submit'))
      expect(onSubmit).not.toHaveBeenCalled()
      expect(field()).toHaveAttribute('data-invalid')
      expect(root()).toHaveAttribute('data-invalid')
      expect(control()).toHaveAttribute('aria-invalid', 'true')
      await waitFor(() => {
        expect(control()).toHaveFocus()
      })
      await draw(SCRIBBLE)
      await user.click(button('Submit'))
      expect(onSubmit).toHaveBeenCalledTimes(1)
      expect(field()).not.toHaveAttribute('data-invalid')
      expect(control()).not.toHaveAttribute('aria-invalid')
    })

    it('the hidden input hands its focus to the Control', async () => {
      await renderPad(<Pad rootProps={{ name: 'signature' }} />)

      await focus(hiddenInput())
      expect(control()).toHaveFocus()
    })

    it('Field validate receives the strokes; a size check with getSignatureBounds refuses a dot', async () => {
      const validate = vi.fn((value: readonly SignatureStroke[]) => {
        const bounds = getSignatureBounds(value, DEFAULT_WIDTHS)
        return bounds && bounds.width >= 50 ? null : 'Sign a little larger.'
      })
      await renderPad(
        <Pad options={{ field: { validate, validationMode: 'onChange' }, error: true }} />,
      )

      await draw([[150, 75]])
      const received = validate.mock.calls.at(-1)![0]
      expect(received).toHaveLength(1)
      expect(coordinates(received[0])).toEqual([[150, 75]])
      expect(field()).toHaveAttribute('data-invalid')
      expect(control()).toHaveAttribute('aria-invalid', 'true')
      expect(describedBy()).toContain(screen.getByTestId('error').id)
      await draw(SCRIBBLE)
      expect(field()).not.toHaveAttribute('data-invalid')
    })

    it('validationMode onBlur validates when focus leaves the Root, not when it moves to a button', async () => {
      const validate = vi.fn(() => null)
      const { user } = await renderPad(
        <Page options={{ field: { validate, validationMode: 'onBlur' } }} />,
      )

      await draw(SCRIBBLE)
      expect(validate).not.toHaveBeenCalled()
      await user.tab()
      expect(clearButton()).toHaveFocus()
      expect(validate).not.toHaveBeenCalled()
      await user.click(button('After'))
      expect(validate).toHaveBeenCalledTimes(1)
      expect((validate.mock.calls[0] as any[])[0]).toHaveLength(1)
    })

    it('sets data-filled, data-dirty, data-focused and data-touched on the Field and the Root', async () => {
      const { user } = await renderPad(<Page />)

      ;[field(), root()].forEach((element) => {
        expect(element).not.toHaveAttribute('data-filled')
        expect(element).not.toHaveAttribute('data-dirty')
        expect(element).not.toHaveAttribute('data-touched')
        expect(element).not.toHaveAttribute('data-focused')
      })
      await draw(SCRIBBLE)
      ;[field(), root()].forEach((element) => {
        expect(element).toHaveAttribute('data-filled')
        expect(element).toHaveAttribute('data-dirty')
        expect(element).toHaveAttribute('data-focused')
        expect(element).not.toHaveAttribute('data-touched')
      })
      await user.tab()
      expect(field()).not.toHaveAttribute('data-touched')
      await user.click(button('After'))
      ;[field(), root()].forEach((element) => {
        expect(element).toHaveAttribute('data-touched')
        expect(element).not.toHaveAttribute('data-focused')
      })
    })

    it('data-dirty clears when Undo returns to the initial strokes', async () => {
      const { user } = await renderPad(<Pad rootProps={{ defaultValue: [LINE] }} />)

      expect(root()).not.toHaveAttribute('data-dirty')
      await draw(SCRIBBLE)
      expect(root()).toHaveAttribute('data-dirty')
      await user.click(undoButton())
      expect(root()).not.toHaveAttribute('data-dirty')
      await user.click(clearButton())
      expect(root()).toHaveAttribute('data-dirty')
    })

    it('focuses the control from a Field label inside a shadow root', async () => {
      const { shadow, container } = shadowContainer()
      const { user } = await render(<Page />, { container })
      await user.click(container.querySelector<HTMLElement>('[data-testid="label"]')!)
      expect(shadow.activeElement).toBe(container.querySelector('[data-testid="control"]'))
    })

    it('a press on the Field label focuses the Control and draws nothing', async () => {
      const onValueChange = vi.fn()
      const { user } = await renderPad(<Page rootProps={{ onValueChange }} />)

      await user.click(label())
      expect(control()).toHaveFocus()
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('a form reset restores defaultValue and empties the history, reason form-reset', async () => {
      const onValueChange = vi.fn()
      const { user } = await renderPad(
        <InForm
          rootProps={{ name: 'signature', format: 'json', defaultValue: [LINE], onValueChange }}
        />,
      )

      await draw(SCRIBBLE)
      await draw(ONE_STROKE)
      await user.click(undoButton())
      expect(undoButton()).not.toHaveAttribute('aria-disabled')
      expect(redoButton()).not.toHaveAttribute('aria-disabled')
      await act(async () => {
        ;(screen.getByTestId('form') as HTMLFormElement).reset()
      })
      await afterReset()
      expect(lastValue(onValueChange)).toEqual([LINE])
      expect(details(onValueChange).reason).toBe('form-reset')
      expect(pathData()).toEqual([getSignatureStrokePath(LINE, DEFAULT_WIDTHS)])
      expect(JSON.parse(hiddenInput().value)).toEqual([LINE])
      expect(undoButton()).toHaveAttribute('aria-disabled', 'true')
      expect(redoButton()).toHaveAttribute('aria-disabled', 'true')
    })

    it('keeps the value when an ancestor calls preventDefault()', async () => {
      const onValueChange = vi.fn()
      await renderPad(
        <InForm rootProps={{ name: 'signature', defaultValue: [LINE], onValueChange }} />,
      )

      await draw(SCRIBBLE)
      expect(paths()).toHaveLength(2)
      expect(undoButton()).not.toHaveAttribute('aria-disabled')
      const reset = () => act(async () => (screen.getByTestId('form') as HTMLFormElement).reset())
      expect(await cancelledReset(reset)).toBe(1)
      expect(paths()).toHaveLength(2)
      expect(undoButton()).not.toHaveAttribute('aria-disabled')
      expect(onValueChange).toHaveBeenCalledTimes(1)
    })

    it('a form reset announces nothing', async () => {
      await renderPad(<InForm rootProps={{ defaultValue: [LINE] }} />)

      await draw(SCRIBBLE)
      await act(async () => {
        ;(screen.getByTestId('form') as HTMLFormElement).reset()
      })
      await afterReset()
      expect(paths()).toHaveLength(1)
      await settle()
      expect(announced()).toBe('')
    })

    it('a form reset during a stroke drops it', async () => {
      const onValueChange = vi.fn()
      await renderPad(<InForm rootProps={{ onValueChange }} />)

      await draw(SCRIBBLE, { release: false })
      await act(async () => {
        ;(screen.getByTestId('form') as HTMLFormElement).reset()
      })
      await afterReset()
      expect(paths()).toHaveLength(0)
      await pointer.up(140, 50)
      await settle()
      expect(values(onValueChange).every((value: any) => value.length === 0)).toBe(true)
      expect(paths()).toHaveLength(0)
    })

    it('disabled: no tab stop, aria-disabled, no stroke, no shortcut, and the hidden input submits nothing', async () => {
      const onValueChange = vi.fn()
      await renderPad(
        <InForm
          rootProps={{
            name: 'signature',
            format: 'json',
            disabled: true,
            defaultValue: [LINE],
            onValueChange,
          }}
        />,
      )

      expect(control()).not.toHaveAttribute('tabindex')
      expect(control()).toHaveAttribute('aria-disabled', 'true')
      expect(control()).toHaveAttribute('data-disabled')
      await draw(SCRIBBLE)
      expect(control()).not.toHaveFocus()
      await act(async () => {
        control().dispatchEvent(new KeyboardEvent('keydown', { key: 'Delete', bubbles: true }))
      })
      await settle()
      expect(onValueChange).not.toHaveBeenCalled()
      expect(paths()).toHaveLength(1)
      expect(hiddenInput()).toHaveAttribute('disabled')
      expect(entries()).toEqual([])
    })

    it('actionsRef changes nothing on a disabled pad', async () => {
      const onValueChange = vi.fn()
      const actionsRef = React.createRef<any>()
      await renderPad(
        <Pad rootProps={{ disabled: true, defaultValue: [LINE], actionsRef, onValueChange }} />,
      )

      let result: boolean | undefined
      await act(async () => {
        result = actionsRef.current.clear()
      })
      expect(result).toBe(false)
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('is disabled by a disabled Field', async () => {
      const onValueChange = vi.fn()
      await renderPad(<Pad rootProps={{ onValueChange }} options={{ field: { disabled: true } }} />)

      expect(control()).toHaveAttribute('aria-disabled', 'true')
      expect(control()).not.toHaveAttribute('tabindex')
      expect(root()).toHaveAttribute('data-disabled')
      await draw(SCRIBBLE)
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('is disabled by a disabled Fieldset', async () => {
      const onValueChange = vi.fn()
      await renderPad(
        <Fieldset.Root disabled>
          <Fieldset.Legend>Lease</Fieldset.Legend>
          <Pad rootProps={{ onValueChange }} />
        </Fieldset.Root>,
      )

      expect(control()).toHaveAttribute('aria-disabled', 'true')
      expect(control()).not.toHaveAttribute('tabindex')
      await draw(SCRIBBLE)
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('becoming disabled during a stroke drops it', async () => {
      const onValueChange = vi.fn()
      const { setProps } = await renderPad(<Pad rootProps={{ onValueChange }} />)

      await draw(SCRIBBLE, { release: false })
      expect(paths()).toHaveLength(1)
      await setProps({ rootProps: { onValueChange, disabled: true } })
      expect(paths()).toHaveLength(0)
      expect(control()).not.toHaveAttribute('tabindex')
      await pointer.up(140, 50)
      await setProps({ rootProps: { onValueChange } })
      await settle()
      expect(onValueChange).not.toHaveBeenCalled()
      expect(paths()).toHaveLength(0)
    })

    it('readOnly keeps the tab stop and the strokes and refuses strokes, shortcuts, buttons and actions; the hidden input is submitted', async () => {
      const onValueChange = vi.fn()
      const actionsRef = React.createRef<any>()
      const { user } = await renderPad(
        <InForm
          rootProps={{
            name: 'signature',
            format: 'json',
            readOnly: true,
            defaultValue: [LINE],
            onValueChange,
            actionsRef,
          }}
        />,
      )

      expect(control()).toHaveAttribute('tabindex', '0')
      expect(control()).toHaveAttribute('aria-disabled', 'true')
      expect(control()).toHaveAttribute('data-readonly')
      expect(paths()).toHaveLength(1)
      await draw(SCRIBBLE)
      await focus(control())
      await fireEvent.keyDown(control(), { key: 'Delete' })
      await fireEvent.keyDown(control(), { key: 'z', ctrlKey: true })
      await user.click(clearButton())
      let result: boolean | undefined
      await act(async () => {
        result = actionsRef.current.clear()
      })
      await settle()
      expect(result).toBe(false)
      expect(onValueChange).not.toHaveBeenCalled()
      expect(paths()).toHaveLength(1)
      expect(JSON.parse(entries()[0][1] as string)).toEqual([LINE])
    })
  })

  describe('exports', () => {
    const wide = { minStrokeWidth: 1, maxStrokeWidth: 9 }

    it('signatureToSVG trims to the strokes’ bounds, widths included, at scale 2', () => {
      const svg = parseSVG(signatureToSVG([DOT], wide))
      const bounds = getSignatureBounds([DOT], wide)!

      expect(svg.tagName.toLowerCase()).toBe('svg')
      const [, , width, height] = viewBox(svg)
      expect(width).toBeCloseTo(bounds.width, 1)
      expect(height).toBeCloseTo(bounds.height, 1)
      expect(parseFloat(svg.getAttribute('width')!)).toBeCloseTo(bounds.width * 2, 1)
      expect(parseFloat(svg.getAttribute('height')!)).toBeCloseTo(bounds.height * 2, 1)
      expect(svg.querySelectorAll('path')).toHaveLength(1)
    })

    it('signatureToSVG adds padding around the trimmed bounds and honours scale', () => {
      const bounds = getSignatureBounds([LINE], DEFAULT_WIDTHS)!
      const svg = parseSVG(signatureToSVG([LINE], { padding: 5, scale: 3 }))

      const [, , width, height] = viewBox(svg)
      expect(width).toBeCloseTo(bounds.width + 10, 1)
      expect(height).toBeCloseTo(bounds.height + 10, 1)
      expect(parseFloat(svg.getAttribute('width')!)).toBeCloseTo((bounds.width + 10) * 3, 1)
    })

    it('signatureToSVG fills the paths with color, black by default, and paints background only when given', () => {
      const plain = parseSVG(signatureToSVG([LINE, DOT], {}))
      expect(
        Array.from(plain.querySelectorAll('path')).map((path) => path.getAttribute('fill')),
      ).toEqual(['#000', '#000'])
      expect(plain.querySelector('rect')).toBe(null)

      const painted = parseSVG(signatureToSVG([LINE, DOT], { color: '#c00', background: '#fff' }))
      expect(
        Array.from(painted.querySelectorAll('path')).map((path) => path.getAttribute('fill')),
      ).toEqual(['#c00', '#c00'])
      expect(painted.querySelector('rect')?.getAttribute('fill')).toBe('#fff')
    })

    it('signatureToSVG with trim false exports the width by height box', () => {
      const svg = parseSVG(signatureToSVG([LINE], { trim: false, width: WIDTH, height: HEIGHT }))

      expect(viewBox(svg).slice(2)).toEqual([WIDTH, HEIGHT])
      expect(parseFloat(svg.getAttribute('width')!)).toBe(WIDTH * 2)
      expect(parseFloat(svg.getAttribute('height')!)).toBe(HEIGHT * 2)
    })

    it('signatureToSVG draws the same outlines as the pad', () => {
      const svg = parseSVG(
        signatureToSVG([LINE, CURVE], { trim: false, width: WIDTH, height: HEIGHT }),
      )

      expect(viewBox(svg)).toEqual([0, 0, WIDTH, HEIGHT])
      expect(
        Array.from(svg.querySelectorAll('path')).map((path) => path.getAttribute('d')),
      ).toEqual([
        getSignatureStrokePath(LINE, DEFAULT_WIDTHS),
        getSignatureStrokePath(CURVE, DEFAULT_WIDTHS),
      ])
    })

    it('exports nothing for an empty value', async () => {
      expect(signatureToSVG([], {})).toBe('')
      expect(signatureToDataURL([], {})).toBe('')
      expect(signatureToDataURL([], { type: 'image/jpeg' })).toBe('')
      expect(await signatureToBlob([], {})).toBe(null)
    })

    it('isSignatureEmpty and getSignatureBounds answer for an empty value', () => {
      expect(isSignatureEmpty([])).toBe(true)
      expect(isSignatureEmpty([DOT])).toBe(false)
      expect(getSignatureBounds([], DEFAULT_WIDTHS)).toBe(null)
    })

    it('signatureToDataURL with image/svg+xml returns the SVG as a data URL', () => {
      const url = signatureToDataURL([LINE], { type: 'image/svg+xml' })

      expect(url.startsWith('data:image/svg+xml')).toBe(true)
      expect(decodeDataURL(url)).toBe(signatureToSVG([LINE], { type: 'image/svg+xml' }))
    })

    it('actionsRef.toSVG() and toDataURL() export nothing while empty, and toBlob() resolves null', async () => {
      const actionsRef = React.createRef<any>()
      await renderPad(<Pad rootProps={{ actionsRef }} />)

      expect(actionsRef.current.toSVG()).toBe('')
      expect(actionsRef.current.toDataURL()).toBe('')
      expect(await actionsRef.current.toBlob()).toBe(null)
    })

    it('actionsRef.toSVG() uses the pad’s widths', async () => {
      const actionsRef = React.createRef<any>()
      await renderPad(
        <Pad
          rootProps={{ actionsRef, defaultValue: [DOT], minStrokeWidth: 1, maxStrokeWidth: 9 }}
        />,
      )

      const [, , width] = viewBox(parseSVG(actionsRef.current.toSVG()))
      expect(width).toBeCloseTo(9, 1)
    })

    describe.skipIf(isJSDOM)('in a browser', () => {
      it('signatureToDataURL renders a PNG of the trimmed bounds at scale 2 with a transparent background', async () => {
        const bounds = getSignatureBounds([DIAGONAL], DEFAULT_WIDTHS)!
        const url = signatureToDataURL([DIAGONAL], {})

        expect(url.startsWith('data:image/png;base64,')).toBe(true)
        const image = await readImage(url, -1, 0)
        expect(Math.abs(image.width - bounds.width * 2)).toBeLessThanOrEqual(1)
        expect(Math.abs(image.height - bounds.height * 2)).toBeLessThanOrEqual(1)
        expect(image.pixel[3]).toBe(0)
      })

      it('signatureToDataURL with image/jpeg paints white under the ink', async () => {
        const url = signatureToDataURL([DIAGONAL], { type: 'image/jpeg' })

        expect(url.startsWith('data:image/jpeg;base64,')).toBe(true)
        const { pixel } = await readImage(url, -1, 0)
        expect(pixel[0]).toBeGreaterThan(245)
        expect(pixel[1]).toBeGreaterThan(245)
        expect(pixel[2]).toBeGreaterThan(245)
      })

      it('signatureToDataURL draws the ink in color', async () => {
        const url = signatureToDataURL([DOT], {
          color: '#ff0000',
          minStrokeWidth: 20,
          maxStrokeWidth: 20,
        })

        const image = await readImage(url, 20, 20)
        expect(image.pixel[0]).toBeGreaterThan(200)
        expect(image.pixel[1]).toBeLessThan(60)
        expect(image.pixel[3]).toBeGreaterThan(200)
      })

      it('signatureToDataURL falls back to PNG for a raster type the browser cannot encode', () => {
        const url = signatureToDataURL([LINE], { type: 'image/gif' as any })

        expect(url.startsWith('data:image/png;base64,')).toBe(true)
      })

      it.each([{ type: 'image/png' }, { type: 'image/jpeg' }, { type: 'image/webp' }])(
        'signatureToBlob resolves a $type Blob',
        async ({ type }) => {
          const blob = await signatureToBlob([LINE], { type: type as any })

          expect(blob).toBeInstanceOf(Blob)
          expect(blob!.type).toBe(type)
          expect(blob!.size).toBeGreaterThan(0)
        },
      )

      it('actionsRef.toSVG() fills the rendered colour and, with trim false, the Control’s box', async () => {
        const actionsRef = React.createRef<any>()
        await render(
          <Pad
            rootProps={{ actionsRef, defaultValue: [LINE] }}
            options={{ strokesProps: { style: { color: 'rgb(204, 0, 0)' } } }}
          />,
        )

        const svg = parseSVG(actionsRef.current.toSVG({ trim: false }))
        expect(viewBox(svg)).toEqual([0, 0, WIDTH, HEIGHT])
        expect(parseFloat(svg.getAttribute('width')!)).toBe(WIDTH * 2)
        const fill = svg.querySelector('path')!.getAttribute('fill')!
        const probe = document.createElement('span')
        probe.style.color = fill
        document.body.appendChild(probe)
        onTestFinished(() => probe.remove())
        expect(getComputedStyle(probe).color).toBe('rgb(204, 0, 0)')
      })

      it('actionsRef.toDataURL() and toBlob() export a PNG by default', async () => {
        const actionsRef = React.createRef<any>()
        await render(<Pad rootProps={{ actionsRef, defaultValue: [LINE] }} />)

        expect(actionsRef.current.toDataURL().startsWith('data:image/png;base64,')).toBe(true)
        const blob = await actionsRef.current.toBlob()
        expect(blob.type).toBe('image/png')
        const jpeg = await actionsRef.current.toBlob({ type: 'image/jpeg' })
        expect(jpeg.type).toBe('image/jpeg')
      })
    })
  })

  describe('touch and scroll', () => {
    it('sets touch-action: none, user-select: none and position: relative on the Control', async () => {
      await renderPad(<Pad />)

      expect(control().style.touchAction).toBe('none')
      expect(control().style.userSelect).toBe('none')
      expect(control().style.position).toBe('relative')
    })

    it.skipIf(isJSDOM)('the Control computes touch-action: none', async () => {
      await render(<Pad />)

      expect(getComputedStyle(control()).touchAction).toBe('none')
    })

    it('prevents a cancelable touchstart and touchmove on the Control while it accepts input', async () => {
      await renderPad(<Pad />)

      expect(await fireEvent.touchStart(control(), { cancelable: true })).toBe(false)
      expect(await fireEvent.touchMove(control(), { cancelable: true })).toBe(false)
    })

    it.each([{ prop: 'disabled' }, { prop: 'readOnly' }])(
      'leaves touchstart and touchmove alone on a $prop pad',
      async ({ prop }) => {
        await renderPad(<Pad rootProps={{ [prop]: true }} />)

        expect(await fireEvent.touchStart(control(), { cancelable: true })).toBe(true)
        expect(await fireEvent.touchMove(control(), { cancelable: true })).toBe(true)
      },
    )

    it('leaves touchmove outside the Control alone', async () => {
      await renderPad(<Page />)

      expect(await fireEvent.touchMove(button('After'), { cancelable: true })).toBe(true)
    })
  })

  describe('the alternative', () => {
    it('a typed name lets the form submit with an empty pad; clearing it makes the pad required again', async () => {
      const onSubmit = vi.fn()
      const { user } = await renderPad(<DrawOrType onSubmit={onSubmit} />)

      expect(hiddenInput()).toHaveAttribute('required')
      await user.click(button('Submit'))
      expect(onSubmit).not.toHaveBeenCalled()
      await waitFor(() => {
        expect(control()).toHaveFocus()
      })

      await user.click(screen.getByTestId('typed'))
      await user.keyboard('Jane Doe')
      expect(hiddenInput()).not.toHaveAttribute('required')
      expect(stateText().textContent).toBe('Empty')
      await user.click(button('Submit'))
      expect(onSubmit).toHaveBeenCalledTimes(1)

      await user.clear(screen.getByTestId('typed'))
      expect(hiddenInput()).toHaveAttribute('required')
      await user.click(button('Submit'))
      expect(onSubmit).toHaveBeenCalledTimes(1)
    })

    it('a drawn signature submits without a typed name', async () => {
      const onSubmit = vi.fn()
      const { user } = await renderPad(<DrawOrType onSubmit={onSubmit} />)

      await draw(SCRIBBLE)
      await user.click(button('Submit'))
      expect(onSubmit).toHaveBeenCalledTimes(1)
    })
  })

  describe('server rendering', () => {
    it('renders the Control with its role, tab stop and state text and the defaultValue paths; the Field label names it after hydration', async () => {
      const { container, hydrate } = await renderToString(
        <Pad rootProps={{ defaultValue: [LINE, DOT] }} />,
      )

      const markup = (testId: string) =>
        container.querySelector(`[data-testid="${testId}"]`) as HTMLElement
      expect(markup('control')).toHaveAttribute('role', 'application')
      expect(markup('control')).toHaveAttribute('tabindex', '0')
      expect(markup('control')).toHaveAttribute('aria-roledescription', 'signature pad')
      expect(markup('control').lastElementChild!.textContent).toBe('Signed')
      expect(
        Array.from(markup('strokes').querySelectorAll('path')).map((path) =>
          path.getAttribute('d'),
        ),
      ).toEqual([
        getSignatureStrokePath(LINE, DEFAULT_WIDTHS),
        getSignatureStrokePath(DOT, DEFAULT_WIDTHS),
      ])
      await hydrate()
      const labelId = markup('label').id
      expect(markup('control').getAttribute('aria-labelledby')?.split(' ')).toContain(labelId)
    })

    it('renders a controlled value’s paths on the server', async () => {
      const { container } = await renderToString(<Pad rootProps={{ value: [CURVE] }} />)

      const markupPaths = container.querySelectorAll('[data-testid="strokes"] path')
      expect(markupPaths).toHaveLength(1)
      expect(markupPaths[0].getAttribute('d')).toBe(getSignatureStrokePath(CURVE, DEFAULT_WIDTHS))
    })

    it('renders the json form value in the server markup', async () => {
      const { container } = await renderToString(
        <Pad rootProps={{ name: 'signature', format: 'json', defaultValue: [DOT] }} />,
      )

      const hidden = container.querySelector('input[name="signature"]') as HTMLInputElement
      expect(JSON.parse(hidden.value)).toEqual([DOT])
    })

    it('renders the svg form value in the server markup', async () => {
      const { container } = await renderToString(
        <Pad rootProps={{ name: 'signature', format: 'svg', defaultValue: [DOT] }} />,
      )

      const hidden = container.querySelector('input[name="signature"]') as HTMLInputElement
      expect(hidden.value.startsWith('data:image/svg+xml')).toBe(true)
      expect(parseSVG(decodeDataURL(hidden.value)).querySelectorAll('path')).toHaveLength(1)
    })

    it('leaves the png form value empty in the server markup and creates no canvas before hydration', async () => {
      const createElement = vi.spyOn(document, 'createElement')
      const { container } = await renderToString(
        <Pad rootProps={{ name: 'signature', defaultValue: [DOT] }} />,
      )

      const hidden = container.querySelector('input[name="signature"]') as HTMLInputElement
      expect(hidden.value).toBe('')
      expect(createElement.mock.calls.some(([tag]) => String(tag).toLowerCase() === 'canvas')).toBe(
        false,
      )
    })

    it.skipIf(isJSDOM)('writes the png form value after hydration', async () => {
      const { container, hydrate } = await renderToString(
        <Pad rootProps={{ name: 'signature', defaultValue: [DOT] }} />,
      )

      await hydrate()
      const hidden = () => container.querySelector('input[name="signature"]') as HTMLInputElement
      await waitFor(() => {
        expect(hidden().value.startsWith('data:image/png;base64,')).toBe(true)
      })
    })
  })

  describe('reasons and details', () => {
    it('a stroke carries its PointerEvent, a shortcut its KeyboardEvent and a button its click; isCanceled is false', async () => {
      const onValueChange = vi.fn()
      const { user } = await renderPad(<Pad rootProps={{ onValueChange }} />)

      await draw(SCRIBBLE)
      expect(details(onValueChange).event).toBeInstanceOf(PointerEvent)
      expect(details(onValueChange).isCanceled).toBe(false)
      await fireEvent.keyDown(control(), { key: 'z', ctrlKey: true })
      expect(details(onValueChange).event).toBeInstanceOf(KeyboardEvent)
      await user.click(redoButton())
      expect(details(onValueChange).event).toBeInstanceOf(MouseEvent)
      expect(reasons(onValueChange)).toEqual(['draw', 'keyboard', 'redo-press'])
    })

    it.each([
      {
        name: 'a stroke',
        before: async () => {},
        run: async () => draw(ONE_STROKE),
      },
      {
        name: 'a Clear',
        before: async () => {},
        run: async (user: any) => user.click(clearButton()),
      },
      {
        name: 'an Undo',
        before: async () => {},
        run: async (user: any) => user.click(undoButton()),
      },
      {
        name: 'a Redo',
        before: async (actionsRef: any) => {
          await act(async () => {
            actionsRef.current.undo()
          })
        },
        run: async (user: any) => user.click(redoButton()),
      },
      {
        name: 'a shortcut',
        before: async () => {},
        run: async () => fireEvent.keyDown(control(), { key: 'Delete' }),
      },
      {
        name: 'an actionsRef call',
        before: async () => {},
        run: async (_user: any, actionsRef: any) =>
          act(async () => {
            actionsRef.current.clear()
          }),
      },
    ])(
      'cancel() in onValueChange refuses $name: the strokes, the history and the region stay',
      async ({ before, run }) => {
        const onValueChange = vi.fn()
        const actionsRef = React.createRef<any>()
        const { user } = await renderPad(
          <Pad rootProps={{ defaultValue: [LINE], onValueChange, actionsRef }} />,
        )

        await draw(SCRIBBLE)
        await before(actionsRef)
        const shown = pathData()
        const undoState = undoButton().getAttribute('aria-disabled')
        const redoState = redoButton().getAttribute('aria-disabled')
        await settle()
        const region = announced()
        onValueChange.mockImplementation(refuse)
        onValueChange.mockClear()
        await focus(control())
        await run(user, actionsRef)
        await settle()
        expect(onValueChange).toHaveBeenCalledTimes(1)
        expect(details(onValueChange).isCanceled).toBe(true)
        expect(pathData()).toEqual(shown)
        expect(undoButton().getAttribute('aria-disabled')).toBe(undoState)
        expect(redoButton().getAttribute('aria-disabled')).toBe(redoState)
        expect(announced()).toBe(region)
      },
    )

    it('a canceled stroke leaves the redo stack as it was', async () => {
      const onValueChange = vi.fn()
      const { user } = await renderPad(<Pad rootProps={{ onValueChange }} />)

      await draw(SCRIBBLE)
      await user.click(undoButton())
      onValueChange.mockImplementation(refuse)
      await draw(ONE_STROKE)
      expect(paths()).toHaveLength(0)
      expect(redoButton()).not.toHaveAttribute('aria-disabled')
      onValueChange.mockImplementation(() => {})
      await user.click(redoButton())
      expect(paths()).toHaveLength(1)
    })
  })

  describe('development warnings', () => {
    it('does not warn for a pad named by its Field', async () => {
      await expect(async () => {
        await render(<Pad rootProps={{ defaultValue: [LINE] }} />)
        await wait(20)
      }).not.toWarnDev()
    })

    it('warns when the Control has no accessible name', async () => {
      await expect(async () => {
        await render(<Pad options={{ field: false }} />)
        await wait(20)
      }).toWarnDev('Control')
    })

    it('does not warn for a Control named by aria-label', async () => {
      await expect(async () => {
        await render(
          <Pad options={{ field: false, controlProps: { 'aria-label': 'Signature' } }} />,
        )
        await wait(20)
      }).not.toWarnDev()
    })

    it('warns when the Control holds no Strokes', async () => {
      await expect(async () => {
        await render(<Pad options={{ strokes: false }} />)
        await wait(20)
      }).toWarnDev('Strokes')
    })

    it('warns for minStrokeWidth greater than maxStrokeWidth, and swaps them', async () => {
      await expect(async () => {
        await render(
          <Pad rootProps={{ minStrokeWidth: 5, maxStrokeWidth: 1, defaultValue: [LINE] }} />,
        )
        await wait(20)
      }).toWarnDev('minStrokeWidth')
      expect(pathData()).toEqual([
        getSignatureStrokePath(LINE, { minStrokeWidth: 1, maxStrokeWidth: 5 }),
      ])
    })

    it.each([
      { prop: 'value', props: { value: 'data:image/png;base64,iVBORw0KGgo=' } },
      { prop: 'defaultValue', props: { defaultValue: { points: [] } } },
    ])('warns for a $prop that is not an array of strokes', async ({ prop, props }) => {
      await expect(async () => {
        await render(<Pad rootProps={props} />)
        await wait(20)
      }).toWarnDev(prop)
    })

    it('warns for a part outside a Root', async () => {
      await expect(async () => {
        await render(<SignaturePad.Clear>Clear</SignaturePad.Clear>)
        await wait(20)
      }).toWarnDev('Root')
    })
  })
})
